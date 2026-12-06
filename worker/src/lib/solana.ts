import { address, createSolanaRpcFromTransport, signature as toSignature, type RpcTransport } from '@solana/kit';
import { getSeekerGenesisTokens } from '@solana-mobile/skr-genesis-token';
import type { Env } from '../env';
import { http, USER_AGENT } from './http';
import { MIN_TRANSFER_LAMPORTS, TRANSFER_MAX_AGE_MS } from './game';

/**
 * The public endpoints (api.devnet/mainnet-beta.solana.com) reject every request carrying the CF-Worker header,
 * which Workers add to all subrequests (also under wrangler dev). Use a provider RPC URL instead.
 */
export const RPC_BLOCKED_HINT =
  'RPC endpoint blocks Cloudflare Workers (public Solana RPC). Set RPC_DEVNET / RPC_MAINNET to a provider URL (Helius, Triton, QuickNode, Alchemy)';

/** kit RPC whose transport goes through `http.fetch` (stubbable in tests, timeout-bounded). */
export function makeRpc(url: string, timeoutMs = 8_000) {
  const transport: RpcTransport = async ({ payload, signal }) => {
    const res = await http.fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'user-agent': USER_AGENT },
      body: JSON.stringify(payload),
      signal: signal ?? AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      if (/blocked/i.test(text)) throw new Error(RPC_BLOCKED_HINT);
      throw new Error(`RPC HTTP ${res.status}${text ? `: ${text.slice(0, 160).trim()}` : ''}`);
    }
    return (await res.json()) as any;
  };
  return createSolanaRpcFromTransport(transport);
}

export const devnetRpc = (env: Env) => makeRpc(env.RPC_DEVNET);
export const mainnetRpc = (env: Env) => makeRpc(env.RPC_MAINNET);
/** RPC for the wallet side (transfers/history): follows CLUSTER. */
export const walletRpc = (env: Env) => (env.CLUSTER === 'mainnet' ? mainnetRpc(env) : devnetRpc(env));

/** Best-effort Seeker Genesis Token lookup on mainnet. Never throws. */
export async function findSgtMint(env: Env, wallet: string, timeoutMs = 4_000): Promise<string | null> {
  try {
    const rpc = makeRpc(env.RPC_MAINNET, timeoutMs);
    const tokens = await getSeekerGenesisTokens(rpc as any, address(wallet), {
      abortSignal: AbortSignal.timeout(timeoutMs),
    });
    return tokens[0]?.mint ?? null;
  } catch (e) {
    console.warn('SGT check failed (ignored)', (e as Error)?.message);
    return null;
  }
}

export async function getLamports(rpcUrl: string, wallet: string): Promise<bigint> {
  const rpc = makeRpc(rpcUrl, 5_000);
  const r = await rpc.getBalance(address(wallet), { commitment: 'confirmed' }).send();
  return BigInt(r.value as unknown as number | bigint);
}

export async function fetchParsedTransaction(rpcUrl: string, sig: string): Promise<ParsedTx | null> {
  const rpc = makeRpc(rpcUrl, 8_000);
  const tx = await rpc
    .getTransaction(toSignature(sig), {
      encoding: 'jsonParsed',
      maxSupportedTransactionVersion: 0,
      commitment: 'confirmed',
    })
    .send();
  return (tx as unknown as ParsedTx) ?? null;
}

// ---------------------------------------------------------------------------
// Pure verification of a jsonParsed transaction for transfer XP.

type N = number | bigint | string;
interface ParsedIx {
  program?: string;
  programId?: string;
  parsed?: { type?: string; info?: Record<string, any> };
}
export interface TokenBal {
  accountIndex: number;
  mint: string;
  owner?: string;
  uiTokenAmount?: { amount?: string };
}
export interface ParsedTx {
  slot?: N;
  blockTime?: N | null;
  meta?: {
    err: unknown;
    innerInstructions?: { index: number; instructions: ParsedIx[] }[] | null;
    preTokenBalances?: TokenBal[] | null;
    postTokenBalances?: TokenBal[] | null;
  } | null;
  transaction?: {
    signatures?: string[];
    message?: {
      accountKeys?: ({ pubkey: string; signer: boolean; writable?: boolean } | string)[];
      instructions?: ParsedIx[];
    };
  };
}

export type TransferCheck =
  | { ok: true; kind: 'sol' | 'spl'; amount: string; destination: string; blockTime: number | null }
  | { ok: false; reason: string };

const big = (v: unknown): bigint => {
  try {
    if (typeof v === 'bigint') return v;
    if (typeof v === 'number') return BigInt(Math.trunc(v));
    if (typeof v === 'string' && /^\d+$/.test(v)) return BigInt(v);
  } catch {}
  return -1n;
};

/**
 * Checks: tx found, succeeded, fee payer == wallet and signed, recent, and contains a System transfer
 * (≥ MIN_TRANSFER_LAMPORTS, not to self) or an SPL transfer / transferChecked authorised by the wallet.
 */
export function verifyTransferTx(tx: ParsedTx | null, wallet: string, now = Date.now()): TransferCheck {
  if (!tx || !tx.transaction?.message) return { ok: false, reason: 'Transaction not found (or not confirmed yet)' };
  if (!tx.meta) return { ok: false, reason: 'Transaction has no status yet' };
  if (tx.meta.err) return { ok: false, reason: 'Transaction failed on-chain' };
  const keys = tx.transaction.message.accountKeys ?? [];
  const first = keys[0];
  const feePayer = typeof first === 'string' ? first : first?.pubkey;
  const feePayerSigned = typeof first === 'string' ? true : !!first?.signer;
  if (feePayer !== wallet || !feePayerSigned) return { ok: false, reason: 'Fee payer is not your wallet' };

  const blockTime = tx.blockTime == null ? null : Number(tx.blockTime) * 1000;
  if (blockTime != null && now - blockTime > TRANSFER_MAX_AGE_MS) {
    return { ok: false, reason: 'Transaction is older than 24 hours' };
  }

  const ixs: ParsedIx[] = [...(tx.transaction.message.instructions ?? [])];
  for (const inner of tx.meta.innerInstructions ?? []) ixs.push(...(inner.instructions ?? []));

  for (const ix of ixs) {
    const type = ix.parsed?.type;
    const info = ix.parsed?.info ?? {};
    if (ix.program === 'system' && (type === 'transfer' || type === 'transferWithSeed')) {
      const lamports = big(info.lamports);
      if (info.source === wallet && info.destination && info.destination !== wallet && lamports >= MIN_TRANSFER_LAMPORTS) {
        return { ok: true, kind: 'sol', amount: lamports.toString(), destination: info.destination, blockTime };
      }
    }
    if (
      (ix.program === 'spl-token' || ix.program === 'spl-token-2022') &&
      (type === 'transfer' || type === 'transferChecked')
    ) {
      const authority = info.authority ?? info.multisigAuthority;
      const raw = type === 'transferChecked' ? info.tokenAmount?.amount : info.amount;
      const amount = big(raw);
      if (authority === wallet && amount > 0n && info.source !== info.destination) {
        return { ok: true, kind: 'spl', amount: amount.toString(), destination: info.destination, blockTime };
      }
    }
  }
  return { ok: false, reason: 'No transfer from your wallet found in this transaction' };
}

// ---------------------------------------------------------------------------
// $KIBO payment check (outfit shop): the wallet paid at least `minRaw` of `mint` to `treasury`.
// Uses the token balance changes in the confirmed tx, so it works for transfer / transferChecked and
// whether or not the treasury's token account was created in the same tx.

export type PaymentCheck = { ok: true; amount: string } | { ok: false; reason: string };

export function verifyTokenPayment(
  tx: ParsedTx | null,
  p: { wallet: string; treasury: string; mint: string; minRaw: bigint },
  now = Date.now(),
): PaymentCheck {
  if (!tx || !tx.transaction?.message) return { ok: false, reason: 'Payment not found (or not confirmed yet)' };
  if (!tx.meta) return { ok: false, reason: 'Payment has no status yet' };
  if (tx.meta.err) return { ok: false, reason: 'Payment failed on-chain' };
  const first = tx.transaction.message.accountKeys?.[0];
  const feePayer = typeof first === 'string' ? first : first?.pubkey;
  const signed = typeof first === 'string' ? true : !!first?.signer;
  if (feePayer !== p.wallet || !signed) return { ok: false, reason: 'Payment was not sent from your wallet' };
  const blockTime = tx.blockTime == null ? null : Number(tx.blockTime) * 1000;
  if (blockTime != null && now - blockTime > TRANSFER_MAX_AGE_MS) return { ok: false, reason: 'Payment is older than 24 hours' };
  const delta = (owner: string) => {
    let d = 0n;
    const pre = new Map((tx.meta!.preTokenBalances ?? []).filter((b) => b.mint === p.mint && b.owner === owner).map((b) => [b.accountIndex, big(b.uiTokenAmount?.amount ?? '0')]));
    for (const b of tx.meta!.postTokenBalances ?? []) {
      if (b.mint !== p.mint || b.owner !== owner) continue;
      d += big(b.uiTokenAmount?.amount ?? '0') - (pre.get(b.accountIndex) ?? 0n);
      pre.delete(b.accountIndex);
    }
    for (const v of pre.values()) d -= v; // account closed in the tx
    return d;
  };
  const received = delta(p.treasury);
  if (received < p.minRaw) return { ok: false, reason: 'Payment amount is too small or went to the wrong address' };
  if (delta(p.wallet) > -p.minRaw) return { ok: false, reason: 'Payment did not come from your token account' };
  return { ok: true, amount: received.toString() };
}

/** SOL payment check: a System transfer of at least `minLamports` from `wallet` to `treasury`. */
export function verifySolPayment(
  tx: ParsedTx | null,
  p: { wallet: string; treasury: string; minLamports: bigint },
  now = Date.now(),
): PaymentCheck {
  if (!tx || !tx.transaction?.message) return { ok: false, reason: 'Payment not found (or not confirmed yet)' };
  if (!tx.meta) return { ok: false, reason: 'Payment has no status yet' };
  if (tx.meta.err) return { ok: false, reason: 'Payment failed on-chain' };
  const first = tx.transaction.message.accountKeys?.[0];
  const feePayer = typeof first === 'string' ? first : first?.pubkey;
  const signed = typeof first === 'string' ? true : !!first?.signer;
  if (feePayer !== p.wallet || !signed) return { ok: false, reason: 'Payment was not sent from your wallet' };
  const blockTime = tx.blockTime == null ? null : Number(tx.blockTime) * 1000;
  if (blockTime != null && now - blockTime > TRANSFER_MAX_AGE_MS) return { ok: false, reason: 'Payment is older than 24 hours' };
  const ixs: ParsedIx[] = [...(tx.transaction.message.instructions ?? [])];
  for (const inner of tx.meta.innerInstructions ?? []) ixs.push(...(inner.instructions ?? []));
  let total = 0n;
  for (const ix of ixs) {
    const info = ix.parsed?.info ?? {};
    if (ix.program === 'system' && ix.parsed?.type === 'transfer' && info.source === p.wallet && info.destination === p.treasury) total += big(info.lamports);
  }
  if (total < p.minLamports) return { ok: false, reason: 'Payment amount is too small or went to the wrong address' };
  return { ok: true, amount: total.toString() };
}

// ---------------------------------------------------------------------------
// Portfolio mix (best effort, mainnet) used to pick the evolution form at level 10.

const STABLES = new Set([
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', // USDC
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', // USDT
  '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo', // PYUSD
]);
const BLUECHIPS = new Set([
  'So11111111111111111111111111111111111111112', // wSOL
  'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', // JUP
  'jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL', // JTO
  'mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So', // mSOL
  'J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn', // JitoSOL
]);

/** Classifies a mainnet wallet's holdings by USD value. Returns null on any failure. */
export async function getPortfolioMix(
  env: Env,
  wallet: string,
  priceLookup: (mints: string[]) => Promise<Record<string, number>>,
): Promise<{ stable: number; bluechip: number; meme: number } | null> {
  try {
    const rpc = makeRpc(env.RPC_MAINNET, 5_000);
    const owner = address(wallet);
    const [bal, accs] = await Promise.all([
      rpc.getBalance(owner).send(),
      rpc
        .getTokenAccountsByOwner(
          owner,
          { programId: address('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA') },
          { encoding: 'jsonParsed' },
        )
        .send(),
    ]);
    const amounts = new Map<string, number>();
    for (const a of (accs as any).value ?? []) {
      const info = a.account?.data?.parsed?.info;
      const ui = Number(info?.tokenAmount?.uiAmountString ?? info?.tokenAmount?.uiAmount ?? 0);
      if (info?.mint && ui > 0) amounts.set(info.mint, (amounts.get(info.mint) ?? 0) + ui);
    }
    const sol = Number(big((bal as any).value)) / 1e9;
    const wsol = 'So11111111111111111111111111111111111111112';
    if (sol > 0) amounts.set(wsol, (amounts.get(wsol) ?? 0) + sol);
    const mints = [...amounts.keys()].slice(0, 30);
    if (!mints.length) return null;
    const prices = await priceLookup(mints);
    const mix = { stable: 0, bluechip: 0, meme: 0 };
    for (const m of mints) {
      const p = prices[m];
      if (!p) continue;
      const usd = p * (amounts.get(m) ?? 0);
      if (STABLES.has(m)) mix.stable += usd;
      else if (BLUECHIPS.has(m)) mix.bluechip += usd;
      else mix.meme += usd;
    }
    return mix.stable + mix.bluechip + mix.meme > 0 ? mix : null;
  } catch (e) {
    console.warn('portfolio mix failed (default form)', (e as Error)?.message);
    return null;
  }
}
