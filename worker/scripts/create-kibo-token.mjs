#!/usr/bin/env node
// One-time DEVNET setup: creates the $KIBO reward token (6 decimals) with the Kibo authority as mint authority,
// then writes KIBO_TOKEN_MINT=<mint> into .dev.vars. Safe to re-run: it refuses if a mint is already set.
//   node scripts/create-kibo-token.mjs
import { readFileSync, appendFileSync } from 'node:fs';
import { createUmi } from '@metaplex-foundation/umi-bundle-defaults';
import { generateSigner, keypairIdentity, publicKey, publicKeyBytes, transactionBuilder } from '@metaplex-foundation/umi';
import bs58 from 'bs58';

const vars = Object.fromEntries(
  readFileSync('.dev.vars', 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).replace(/^"|"$/g, '')]),
);
if (vars.KIBO_TOKEN_MINT) {
  console.log('KIBO_TOKEN_MINT already set:', vars.KIBO_TOKEN_MINT);
  process.exit(0);
}
const secret = vars.KIBO_AUTHORITY_SECRET.trim();
const bytes = secret.startsWith('[') ? Uint8Array.from(JSON.parse(secret)) : bs58.decode(secret);
const umi = createUmi('https://api.devnet.solana.com', { commitment: 'confirmed' });
umi.use(keypairIdentity(umi.eddsa.createKeypairFromSecretKey(bytes)));

const SYSTEM = publicKey('11111111111111111111111111111111');
const TOKEN = publicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
const mint = generateSigner(umi);
const lamports = (await umi.rpc.getRent(82)).basisPoints;

const create = new Uint8Array(52);
const dv = new DataView(create.buffer);
dv.setUint32(0, 0, true); // CreateAccount
dv.setBigUint64(4, lamports, true);
dv.setBigUint64(12, 82n, true);
create.set(publicKeyBytes(TOKEN), 20);

const init = new Uint8Array(35);
init[0] = 20; // InitializeMint2
init[1] = 6; // decimals
init.set(publicKeyBytes(umi.identity.publicKey), 2);
init[34] = 0; // no freeze authority

await transactionBuilder()
  .add({
    instruction: {
      programId: SYSTEM,
      keys: [
        { pubkey: umi.identity.publicKey, isSigner: true, isWritable: true },
        { pubkey: mint.publicKey, isSigner: true, isWritable: true },
      ],
      data: create,
    },
    signers: [umi.identity, mint],
    bytesCreatedOnChain: 82,
  })
  .add({ instruction: { programId: TOKEN, keys: [{ pubkey: mint.publicKey, isSigner: false, isWritable: true }], data: init }, signers: [], bytesCreatedOnChain: 0 })
  .send(umi, { commitment: 'confirmed' });
// Poll over HTTP (no websocket needed).
let ok = false;
for (let i = 0; i < 30 && !ok; i++) {
  await new Promise((r) => setTimeout(r, 1500));
  ok = (await umi.rpc.getAccount(mint.publicKey)).exists;
}
if (!ok) throw new Error('Mint account not found after 45s');

appendFileSync('.dev.vars', `\nKIBO_TOKEN_MINT=${mint.publicKey}\n`);
console.log('Created $KIBO devnet mint:', mint.publicKey.toString());
