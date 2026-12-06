#!/usr/bin/env node
// Creates a DEVNET "Kibo authority" keypair and a JWT secret in worker/.dev.vars (gitignored).
// It never requests airdrops; fund the printed address yourself from the devnet faucet.
//
//   node scripts/keygen.mjs           # create .dev.vars (refuses to overwrite an existing authority)
//   node scripts/keygen.mjs --force   # replace KIBO_AUTHORITY_SECRET
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import bs58 from 'bs58';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const file = join(root, '.dev.vars');
const force = process.argv.includes('--force');

function parseVars(text) {
  const out = new Map();
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (m) out.set(m[1], m[2]);
  }
  return out;
}

const existing = existsSync(file) ? readFileSync(file, 'utf8') : '';
const vars = parseVars(existing);

if (vars.get('KIBO_AUTHORITY_SECRET') && !force) {
  console.error('.dev.vars already has KIBO_AUTHORITY_SECRET. Use --force to replace it.');
  process.exit(1);
}

// Ed25519 keypair via Node crypto; Solana secret key = 32-byte seed || 32-byte public key.
const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const d = Buffer.from(privateKey.export({ format: 'jwk' }).d, 'base64url');
const x = Buffer.from(publicKey.export({ format: 'jwk' }).x, 'base64url');
const secret = Buffer.concat([d, x]);
const address = bs58.encode(x);

vars.set('KIBO_AUTHORITY_SECRET', bs58.encode(secret));
if (!vars.get('JWT_SECRET') || vars.get('JWT_SECRET').startsWith('change-me')) {
  vars.set('JWT_SECRET', randomBytes(32).toString('base64url'));
}
for (const k of ['CG_API_KEY', 'JUP_API_KEY', 'JUP_REFERRAL_ACCOUNT']) if (!vars.has(k)) vars.set(k, '');

const body =
  '# Local secrets for `wrangler dev --local`. NEVER commit this file.\n' +
  [...vars.entries()].map(([k, v]) => `${k}=${v}`).join('\n') +
  '\n';
writeFileSync(file, body, { mode: 0o600 });

console.log(`
Kibo authority (DEVNET) created and written to worker/.dev.vars
  Public key: ${address}

Fund it on devnet (needs ~0.5-1 SOL for many mints; each mint costs ~0.003-0.004 SOL):
  1. https://faucet.solana.com  -> paste the public key, choose Devnet, request SOL
  2. or with the Solana CLI:  solana airdrop 1 ${address} --url devnet
Check the balance:
  solana balance ${address} --url devnet
  https://explorer.solana.com/address/${address}?cluster=devnet

For a deployed worker (later), store secrets with:
  npx wrangler secret put KIBO_AUTHORITY_SECRET
  npx wrangler secret put JWT_SECRET
This keypair is for DEVNET only. Never reuse it on mainnet.
`);
