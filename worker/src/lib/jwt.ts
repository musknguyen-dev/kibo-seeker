import { SignJWT, jwtVerify } from 'jose';
import type { Env } from '../env';
import { err } from './errors';

const ISSUER = 'kibo-api';
export const SESSION_TTL_SECONDS = 24 * 3600;

function key(env: Env): Uint8Array {
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 16) {
    throw err(503, 'SERVER_NOT_CONFIGURED', 'JWT_SECRET is not set (min 16 chars)');
  }
  return new TextEncoder().encode(env.JWT_SECRET);
}

export async function signSession(env: Env, wallet: string): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(wallet)
    .setIssuer(ISSUER)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(key(env));
}

export async function verifySession(env: Env, token: string): Promise<string> {
  const k = key(env);
  try {
    const { payload } = await jwtVerify(token, k, { issuer: ISSUER, algorithms: ['HS256'] });
    if (!payload.sub) throw new Error('no sub');
    return payload.sub;
  } catch {
    throw err(401, 'UNAUTHORIZED', 'Invalid or expired session');
  }
}
