import type { MiddlewareHandler } from 'hono';
import type { AppEnv } from '../env';
import { err } from '../lib/errors';
import { verifySession } from '../lib/jwt';

/** Paths that do not need a session. Everything else requires `Authorization: Bearer <JWT>`. */
export function isPublicPath(path: string): boolean {
  return (
    path === '/health' ||
    path === '/' ||
    path.startsWith('/auth/') ||
    path.startsWith('/meta/') ||
    path.startsWith('/img/')
  );
}

export const auth: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (c.req.method === 'OPTIONS' || isPublicPath(c.req.path)) return next();
  const h = c.req.header('authorization') ?? '';
  const m = /^Bearer\s+(.+)$/i.exec(h);
  if (!m) throw err(401, 'UNAUTHORIZED', 'Missing Authorization: Bearer <token>');
  c.set('wallet', await verifySession(c.env, m[1].trim()));
  await next();
};
