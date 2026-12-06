import { publicKey, transactionBuilder } from '@metaplex-foundation/umi';
import { getBase58Decoder } from '@solana/kit';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { err } from '../lib/errors';
import { authorityUmi } from '../lib/kibo-nft';

// DEVNET ONLY: gives a signed-in wallet a small amount of test SOL from the Kibo authority, because the
// public devnet faucet is often rate-limited and judges test with an empty Fake Wallet.
// One drip per wallet per 24h, plus a global daily cap so the authority can't be drained.
export const FAUCET_LAMPORTS = 100_000_000n; // 0.1 devnet SOL
const GLOBAL_DAILY_CAP = 200;
const SYSTEM_PROGRAM = publicKey('11111111111111111111111111111111');

export function transferData(lamports: bigint) {
  const data = new Uint8Array(12);
  const view = new DataView(data.buffer);
  view.setUint32(0, 2, true); // SystemInstruction::Transfer
  view.setBigUint64(4, lamports, true);
  return data;
}

export const faucetRoutes = new Hono<AppEnv>();

faucetRoutes.post('/', async (c) => {
  if (c.env.CLUSTER !== 'devnet') throw err(409, 'FAUCET_DEVNET_ONLY', 'Test SOL is only available on devnet');
  const wallet = c.get('wallet')!;
  const day = new Date().toISOString().slice(0, 10);
  const userKey = `faucet:${wallet}`;
  const globalKey = `faucet-count:${day}`;
  if (await c.env.KV.get(userKey)) throw err(429, 'FAUCET_COOLDOWN', 'You already got test SOL today. Try again tomorrow.');
  const count = Number((await c.env.KV.get(globalKey)) ?? '0');
  if (count >= GLOBAL_DAILY_CAP) throw err(429, 'FAUCET_EMPTY', 'The Kibo test faucet is resting for today.');
  // Reserve the slot before sending so parallel requests can't double-drip.
  await c.env.KV.put(userKey, '1', { expirationTtl: 86_400 });
  await c.env.KV.put(globalKey, String(count + 1), { expirationTtl: 172_800 });
  // Build + send. Only if sending itself fails (nothing reached the network) do we release the per-wallet lock;
  // once a transaction is broadcast the lock stays for 24h even if confirmation is slow, so a drip can't repeat.
  let signature: string;
  try {
    const { umi } = await authorityUmi(c.env);
    const sigBytes = await transactionBuilder()
      .add({
        instruction: {
          programId: SYSTEM_PROGRAM,
          keys: [
            { pubkey: umi.identity.publicKey, isSigner: true, isWritable: true },
            { pubkey: publicKey(wallet), isSigner: false, isWritable: true },
          ],
          data: transferData(FAUCET_LAMPORTS),
        },
        signers: [umi.identity],
        bytesCreatedOnChain: 0,
      })
      .send(umi, { commitment: 'confirmed' });
    signature = getBase58Decoder().decode(sigBytes);
  } catch (e) {
    await c.env.KV.delete(userKey);
    throw e;
  }
  // Confirm by polling over plain HTTP (works with any RPC, no websocket needed).
  const status = await pollSignature(c.env.RPC_DEVNET, signature, 30_000);
  return c.json({ sent: Number(FAUCET_LAMPORTS) / 1e9, signature, status, cluster: 'devnet' });
});

export async function pollSignature(rpcUrl: string, signature: string, timeoutMs: number): Promise<'confirmed' | 'finalized' | 'failed' | 'pending'> {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const r = await fetch(rpcUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getSignatureStatuses', params: [[signature], { searchTransactionHistory: false }] }),
    }).catch(() => null);
    const v = r && r.ok ? ((await r.json()) as any)?.result?.value?.[0] : null;
    if (v?.err) return 'failed';
    if (v?.confirmationStatus === 'finalized') return 'finalized';
    if (v?.confirmationStatus === 'confirmed') return 'confirmed';
    await new Promise((res) => setTimeout(res, 1500));
  }
  return 'pending';
}
