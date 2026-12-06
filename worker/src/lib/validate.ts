import type { Context } from 'hono';
import { z } from 'zod';
import { isAddress } from '@solana/kit';
import { err } from './errors';

export async function parseJson<T extends z.ZodTypeAny>(c: Context, schema: T): Promise<z.infer<T>> {
  let raw: unknown;
  try {
    const text = await c.req.text();
    raw = text.length ? JSON.parse(text) : {};
  } catch {
    throw err(400, 'INVALID_JSON', 'Request body must be valid JSON');
  }
  return schema.parse(raw);
}

export function parseQuery<T extends z.ZodTypeAny>(c: Context, schema: T): z.infer<T> {
  return schema.parse(c.req.query());
}

export function parseParams<T extends z.ZodTypeAny>(c: Context, schema: T): z.infer<T> {
  return schema.parse(c.req.param());
}

/** A Solana base58 address (32-byte public key). */
export const zAddress = z
  .string()
  .trim()
  .min(32)
  .max(44)
  .refine((s) => isAddress(s), { message: 'Not a valid Solana address' });

/** A base58 transaction signature (64 bytes → 86-88 chars). */
export const zSignature = z
  .string()
  .trim()
  .regex(/^[1-9A-HJ-NP-Za-km-z]{64,90}$/, 'Not a valid transaction signature');

/** CoinGecko onchain network id, e.g. "solana", "eth", "base". */
export const zNetwork = z
  .string()
  .trim()
  .regex(/^[a-z0-9_-]{2,40}$/, 'Invalid network id');

/** Generic onchain pool/token address on any network (base58 or 0x hex). */
export const zOnchainAddress = z
  .string()
  .trim()
  .regex(/^(0x[0-9a-fA-F]{40}|[1-9A-HJ-NP-Za-km-z]{32,44})$/, 'Invalid address');
