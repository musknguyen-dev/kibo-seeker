import { verifySignIn } from '@solana/wallet-standard-util';
import type { SolanaSignInInput, SolanaSignInOutput } from '@solana/wallet-standard-features';
import { z } from 'zod';
import { zAddress } from './validate';

export const SIWS_STATEMENT = 'Sign in to Kibo. This is free and does not move funds.';
export const SIWS_CHAIN_ID = 'solana:devnet';
export const NONCE_TTL_SECONDS = 600;

export function randomNonce(bytes = 16): string {
  const b = new Uint8Array(bytes);
  crypto.getRandomValues(b);
  // hex: 32 chars for 16 bytes, alphanumeric as SIWS requires
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export function buildSignInInput(domain: string, address: string, now = Date.now(), nonce = randomNonce()) {
  return {
    domain,
    address,
    statement: SIWS_STATEMENT,
    nonce,
    issuedAt: new Date(now).toISOString(),
    expirationTime: new Date(now + NONCE_TTL_SECONDS * 1000).toISOString(),
    chainId: SIWS_CHAIN_ID,
  } satisfies SolanaSignInInput;
}

const b64 = z
  .string()
  .min(1)
  .max(4096)
  .regex(/^[A-Za-z0-9+/_-]+={0,2}$/, 'Must be base64');

export const zSignInInput = z
  .object({
    domain: z.string().min(1).max(253),
    address: zAddress,
    statement: z.string().max(500).optional(),
    uri: z.string().max(500).optional(),
    version: z.string().max(10).optional(),
    chainId: z.string().max(64).optional(),
    nonce: z.string().min(16).max(128),
    issuedAt: z.string().max(64).optional(),
    expirationTime: z.string().max(64).optional(),
    notBefore: z.string().max(64).optional(),
    requestId: z.string().max(128).optional(),
    resources: z.array(z.string().max(500)).max(20).optional(),
  })
  .strict();

export const zVerifyBody = z.object({
  input: zSignInInput,
  output: z.object({
    account: z.object({ address: zAddress, publicKey: b64 }),
    signedMessage: b64,
    signature: b64,
  }),
});

export function b64ToBytes(s: string): Uint8Array {
  const norm = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(norm + '='.repeat((4 - (norm.length % 4)) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function bytesToB64(b: Uint8Array): string {
  let s = '';
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s);
}

export type VerifyBody = z.infer<typeof zVerifyBody>;

/** Runs the wallet-standard cryptographic check (message ↔ input match + ed25519 signature). */
export function verifySiwsSignature(body: VerifyBody): boolean {
  const output: SolanaSignInOutput = {
    account: {
      address: body.output.account.address,
      publicKey: b64ToBytes(body.output.account.publicKey),
      chains: [],
      features: [],
    },
    signedMessage: b64ToBytes(body.output.signedMessage),
    signature: b64ToBytes(body.output.signature),
  };
  try {
    return verifySignIn(body.input as SolanaSignInInput, output);
  } catch {
    return false;
  }
}
