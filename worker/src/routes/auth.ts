import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../env';
import { err } from '../lib/errors';
import { parseJson, zAddress } from '../lib/validate';
import { buildSignInInput, NONCE_TTL_SECONDS, SIWS_CHAIN_ID, SIWS_STATEMENT, verifySiwsSignature, zVerifyBody } from '../lib/siws';
import { signSession } from '../lib/jwt';
import { findSgtMint } from '../lib/solana';
import { getPet, getUser, petView, upsertUser } from '../lib/store';

export const authRoutes = new Hono<AppEnv>();

authRoutes.post('/nonce', async (c) => {
  const { address } = await parseJson(c, z.object({ address: zAddress }));
  const input = buildSignInInput(c.env.SIWS_DOMAIN, address);
  await c.env.KV.put(`nonce:${input.nonce}`, address, { expirationTtl: NONCE_TTL_SECONDS });
  return c.json(input);
});

authRoutes.post('/verify', async (c) => {
  const body = await parseJson(c, zVerifyBody);
  const { input, output } = body;
  const now = Date.now();

  if (input.domain !== c.env.SIWS_DOMAIN) throw err(401, 'SIWS_BAD_DOMAIN', 'Sign-in domain does not match');
  if (input.statement !== SIWS_STATEMENT || input.chainId !== SIWS_CHAIN_ID) {
    throw err(401, 'SIWS_BAD_INPUT', 'Sign-in statement or chain does not match');
  }
  if (input.address !== output.account.address) throw err(401, 'SIWS_ADDRESS_MISMATCH', 'Address mismatch');
  const exp = input.expirationTime ? Date.parse(input.expirationTime) : NaN;
  if (!Number.isFinite(exp) || exp <= now) throw err(401, 'SIWS_EXPIRED', 'Sign-in request expired');
  const iat = input.issuedAt ? Date.parse(input.issuedAt) : NaN;
  if (!Number.isFinite(iat) || iat > now + 60_000) throw err(401, 'SIWS_BAD_INPUT', 'Invalid issuedAt');
  if (input.notBefore && Date.parse(input.notBefore) > now) throw err(401, 'SIWS_NOT_YET_VALID', 'Not valid yet');

  // Nonce must exist for this address. Consume it before signature checks so a nonce is never reusable.
  const nonceKey = `nonce:${input.nonce}`;
  const stored = await c.env.KV.get(nonceKey);
  if (stored === null) throw err(401, 'SIWS_BAD_NONCE', 'Unknown or already used nonce');
  await c.env.KV.delete(nonceKey);
  if (stored !== input.address) throw err(401, 'SIWS_BAD_NONCE', 'Nonce was issued for a different address');

  if (!verifySiwsSignature(body)) throw err(401, 'SIWS_BAD_SIGNATURE', 'Signature verification failed');

  const wallet = input.address;
  const existing = await getUser(c.env, wallet);
  const sgtMint = await findSgtMint(c.env, wallet); // best effort, never blocks
  await upsertUser(c.env, wallet, sgtMint, now);
  const [user, pet] = await Promise.all([getUser(c.env, wallet), getPet(c.env, wallet)]);
  const token = await signSession(c.env, wallet);
  return c.json({
    token,
    expiresIn: 24 * 3600,
    newUser: !existing,
    user: { wallet: user!.wallet, sgtMint: user!.sgt_mint, createdAt: user!.created_at },
    pet: pet ? petView(pet) : null,
  });
});
