// Kibo pet NFTs on DEVNET via Metaplex Core. The server's "Kibo authority" keypair is fee payer and
// update authority; the user's wallet is the owner. The server never sees user private keys.
import { createUmi } from '@metaplex-foundation/umi-bundle-defaults';
import { generateSigner, keypairIdentity, publicKey, type Umi } from '@metaplex-foundation/umi';
import { create, fetchAssetV1, mplCore, update, updatePlugin } from '@metaplex-foundation/mpl-core';
import { getBase58Decoder, getBase58Encoder } from '@solana/kit';
import type { Env } from '../env';
import { err } from './errors';
import { USER_AGENT } from './http';
import { makeRpc, getLamports } from './solana';
import { petAttributes, petNftName, type PetState } from './game';

/** Minimum authority balance before we attempt a mint/update (0.01 SOL). */
export const MIN_AUTHORITY_LAMPORTS = 10_000_000n;

/** Parses a base58 secret key or a JSON array of 64 bytes (Solana CLI format). */
export function parseSecretKey(secret: string): Uint8Array {
  const s = secret.trim();
  let bytes: Uint8Array;
  if (s.startsWith('[')) {
    const arr = JSON.parse(s);
    if (!Array.isArray(arr) || arr.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
      throw new Error('Secret JSON must be an array of bytes');
    }
    bytes = Uint8Array.from(arr);
  } else {
    bytes = Uint8Array.from(getBase58Encoder().encode(s));
  }
  if (bytes.length !== 64) throw new Error(`Secret key must be 64 bytes, got ${bytes.length}`);
  return bytes;
}

const notReady = (why: string) =>
  err(503, 'AUTHORITY_NOT_READY', `Kibo authority is not ready: ${why}. See worker/README.md (npm run keygen, fund on devnet).`);

/** The authority's public address (treasury for $KIBO shop payments), or null if no secret is set. No RPC. */
export function authorityAddress(env: Env): string | null {
  if (!env.KIBO_AUTHORITY_SECRET) return null;
  try {
    const sk = parseSecretKey(env.KIBO_AUTHORITY_SECRET);
    return getBase58Decoder().decode(sk.slice(32, 64));
  } catch {
    return null;
  }
}

/** Builds an Umi instance bound to the authority, or throws AUTHORITY_NOT_READY. */
export async function authorityUmi(env: Env): Promise<{ umi: Umi; authority: string }> {
  if (!env.KIBO_AUTHORITY_SECRET) throw notReady('KIBO_AUTHORITY_SECRET is not set');
  let umi: Umi;
  try {
    umi = createUmi(env.RPC_DEVNET, { commitment: 'confirmed', httpHeaders: { 'user-agent': USER_AGENT } }).use(mplCore());
    const kp = umi.eddsa.createKeypairFromSecretKey(parseSecretKey(env.KIBO_AUTHORITY_SECRET));
    umi.use(keypairIdentity(kp));
  } catch (e) {
    throw notReady(`invalid KIBO_AUTHORITY_SECRET (${(e as Error).message})`);
  }
  const authority = umi.identity.publicKey.toString();
  const cacheKey = `authority-funded:${authority}`;
  if (!(await env.KV.get(cacheKey))) {
    let lamports: bigint;
    try {
      lamports = await getLamports(env.RPC_DEVNET, authority);
    } catch (e) {
      throw notReady(`could not read balance from devnet RPC (${(e as Error).message})`);
    }
    if (lamports < MIN_AUTHORITY_LAMPORTS) {
      throw notReady(`authority ${authority} has ${Number(lamports) / 1e9} SOL on devnet; fund it with the faucet`);
    }
    await env.KV.put(cacheKey, '1', { expirationTtl: 60 });
  }
  return { umi, authority };
}

/** Polls signature status until confirmed (avoids websocket subscriptions, which Workers lack). */
async function waitConfirmed(env: Env, sig: string, timeoutMs = 30_000): Promise<void> {
  const rpc = makeRpc(env.RPC_DEVNET, 5_000);
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const r: any = await rpc.getSignatureStatuses([sig as any]).send();
    const st = r.value?.[0];
    if (st?.err) throw err(502, 'TX_FAILED', `Devnet transaction failed: ${JSON.stringify(st.err)}`);
    if (st && (st.confirmationStatus === 'confirmed' || st.confirmationStatus === 'finalized')) return;
    await new Promise((res) => setTimeout(res, 1_000));
  }
  throw err(504, 'TX_TIMEOUT', `Devnet transaction ${sig} not confirmed in time`);
}

const sigToString = (sig: Uint8Array) => getBase58Decoder().decode(sig);

export async function mintPet(env: Env, owner: string, pet: PetState, origin: string) {
  const { umi } = await authorityUmi(env);
  const asset = generateSigner(umi);
  const assetAddress = asset.publicKey.toString();
  const builder = create(umi, {
    asset,
    owner: publicKey(owner),
    updateAuthority: umi.identity.publicKey,
    name: petNftName(pet.name),
    uri: `${origin}/meta/${assetAddress}`,
    plugins: [{ type: 'Attributes', attributeList: petAttributes(pet) }],
  });
  let signature: string;
  try {
    signature = sigToString(await builder.send(umi, { skipPreflight: false, commitment: 'confirmed' }));
  } catch (e) {
    throw err(502, 'MINT_FAILED', `Could not send mint transaction: ${(e as Error).message}`);
  }
  await waitConfirmed(env, signature);
  return { asset: assetAddress, signature };
}

/** Rewrites the FULL attribute list (Core replaces the list on update). */
export async function updatePetAttributes(env: Env, asset: string, pet: PetState) {
  const { umi } = await authorityUmi(env);
  let signature: string;
  try {
    signature = sigToString(
      await updatePlugin(umi, {
        asset: publicKey(asset),
        plugin: { type: 'Attributes', attributeList: petAttributes(pet) },
      }).send(umi, { skipPreflight: false, commitment: 'confirmed' }),
    );
  } catch (e) {
    throw err(502, 'UPDATE_FAILED', `Could not update attributes: ${(e as Error).message}`);
  }
  await waitConfirmed(env, signature);
  return { signature };
}

export async function renamePetOnChain(env: Env, asset: string, name: string) {
  const { umi } = await authorityUmi(env);
  let signature: string;
  try {
    const a = await fetchAssetV1(umi, publicKey(asset));
    signature = sigToString(
      await update(umi, { asset: a, name: petNftName(name) }).send(umi, { skipPreflight: false, commitment: 'confirmed' }),
    );
  } catch (e) {
    throw err(502, 'UPDATE_FAILED', `Could not rename asset: ${(e as Error).message}`);
  }
  await waitConfirmed(env, signature);
  return { signature };
}
