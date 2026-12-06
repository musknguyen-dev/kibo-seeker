#!/usr/bin/env node
// Local smoke test against `npm run dev`: signs in with a throwaway keypair (SIWS), then hits a few routes.
//   node scripts/smoke.mjs [baseUrl]   (default http://127.0.0.1:8787)
import { ed25519 } from '@noble/curves/ed25519';
import bs58 from 'bs58';
import { createSignInMessage } from '@solana/wallet-standard-util';

const base = process.argv[2] ?? 'http://127.0.0.1:8787';
const b64 = (u) => Buffer.from(u).toString('base64');
const show = async (label, r) => console.log(label.padEnd(20), r.status, (await r.text()).slice(0, 300));

const secret = ed25519.utils.randomPrivateKey();
const pub = ed25519.getPublicKey(secret);
const address = bs58.encode(pub);
const nr = await fetch(`${base}/auth/nonce`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ address }),
});
const input = await nr.json();
console.log('POST /auth/nonce'.padEnd(20), nr.status, JSON.stringify(input));
const msg = createSignInMessage(input);
const vr = await fetch(`${base}/auth/verify`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({
    input,
    output: { account: { address, publicKey: b64(pub) }, signedMessage: b64(msg), signature: b64(ed25519.sign(msg, secret)) },
  }),
});
const v = await vr.json();
console.log('POST /auth/verify'.padEnd(20), vr.status, v.token ? 'token issued' : JSON.stringify(v));
if (!v.token) process.exit(1);
const h = { authorization: `Bearer ${v.token}`, 'content-type': 'application/json' };
const g = (p) => fetch(`${base}${p}`, { headers: h })
await show('quote SOL->USDC', await g('/trade/quote?inputMint=So11111111111111111111111111111111111111112&outputMint=EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v&amount=100000000'))
await show('tokens jup', await g('/trade/tokens?q=jup'))
await show('bridge chains', await g('/trade/bridge/chains'))
await show('bridge tokens arb', await g('/trade/bridge/tokens?chain=arb'))
await show('bridge quote', await g('/trade/bridge/quote?fromToken=So11111111111111111111111111111111111111112&toChain=arb&toToken=0x0000000000000000000000000000000000000000&amount=500000000&toAddress=0x000000000000000000000000000000000000dEaD'))
