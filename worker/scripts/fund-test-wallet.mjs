#!/usr/bin/env node
// DEVNET helper for testing purchases: sends test SOL and mints test $KIBO from the Kibo authority to a wallet.
//   node scripts/fund-test-wallet.mjs <address> [sol=0.2] [kibo=200]
import { readFileSync } from 'node:fs';
import { createUmi } from '@metaplex-foundation/umi-bundle-defaults';
import { keypairIdentity, publicKey, publicKeyBytes, transactionBuilder } from '@metaplex-foundation/umi';
import bs58 from 'bs58';

const [to, solArg = '0.2', kiboArg = '200'] = process.argv.slice(2);
if (!to) throw new Error('usage: node scripts/fund-test-wallet.mjs <address> [sol] [kibo]');
const vars = Object.fromEntries(
  readFileSync('.dev.vars', 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).replace(/^"|"$/g, '')]),
);
const secret = vars.KIBO_AUTHORITY_SECRET.trim();
const bytes = secret.startsWith('[') ? Uint8Array.from(JSON.parse(secret)) : bs58.decode(secret);
const umi = createUmi('https://api.devnet.solana.com', { commitment: 'confirmed' });
umi.use(keypairIdentity(umi.eddsa.createKeypairFromSecretKey(bytes)));
console.log('authority', umi.identity.publicKey.toString());

const SYSTEM = publicKey('11111111111111111111111111111111');
const TOKEN = publicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
const ATA = publicKey('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL');
const owner = publicKey(to);
const mint = publicKey(vars.KIBO_TOKEN_MINT);
const [ata] = umi.eddsa.findPda(ATA, [publicKeyBytes(owner), publicKeyBytes(TOKEN), publicKeyBytes(mint)]);

const transfer = new Uint8Array(12);
new DataView(transfer.buffer).setUint32(0, 2, true);
new DataView(transfer.buffer).setBigUint64(4, BigInt(Math.round(Number(solArg) * 1e9)), true);
const mintTo = new Uint8Array(9);
mintTo[0] = 7;
new DataView(mintTo.buffer).setBigUint64(1, BigInt(Math.round(Number(kiboArg) * 1e6)), true);
const me = umi.identity.publicKey;

const sig = await transactionBuilder()
  .add({ instruction: { programId: SYSTEM, keys: [{ pubkey: me, isSigner: true, isWritable: true }, { pubkey: owner, isSigner: false, isWritable: true }], data: transfer }, signers: [umi.identity], bytesCreatedOnChain: 0 })
  .add({
    instruction: {
      programId: ATA,
      keys: [
        { pubkey: me, isSigner: true, isWritable: true },
        { pubkey: ata, isSigner: false, isWritable: true },
        { pubkey: owner, isSigner: false, isWritable: false },
        { pubkey: mint, isSigner: false, isWritable: false },
        { pubkey: SYSTEM, isSigner: false, isWritable: false },
        { pubkey: TOKEN, isSigner: false, isWritable: false },
      ],
      data: new Uint8Array([1]), // CreateIdempotent
    },
    signers: [],
    bytesCreatedOnChain: 165,
  })
  .add({ instruction: { programId: TOKEN, keys: [{ pubkey: mint, isSigner: false, isWritable: true }, { pubkey: ata, isSigner: false, isWritable: true }, { pubkey: me, isSigner: true, isWritable: false }], data: mintTo }, signers: [], bytesCreatedOnChain: 0 })
  .send(umi, { commitment: 'confirmed' });
console.log('sent', solArg, 'SOL +', kiboArg, 'KIBO →', to, bs58.encode(sig));
