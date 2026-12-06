import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../env';
import { err } from '../lib/errors';
import { petAttributes, petNftName } from '../lib/game';
import { parseParams, zAddress } from '../lib/validate';
import type { PetRow } from '../lib/store';

export const metaRoutes = new Hono<AppEnv>();

metaRoutes.get('/:asset', async (c) => {
  const { asset } = parseParams(c, z.object({ asset: zAddress }));
  const pet = await c.env.DB.prepare('SELECT * FROM pets WHERE asset = ?').bind(asset).first<PetRow>();
  if (!pet) throw err(404, 'NOT_FOUND', 'Unknown Kibo asset');
  const origin = new URL(c.req.url).origin;
  c.header('cache-control', 'public, max-age=60');
  return c.json({
    name: petNftName(pet.name),
    symbol: 'KIBO',
    description: 'Kibo is a plush pet that grows when you invest wisely. Level, XP, form and mood live on-chain (devnet).',
    image: `${origin}/img/kibo.png`,
    external_url: origin,
    attributes: petAttributes(pet).map((a) => ({ trait_type: a.key, value: a.value })),
    properties: { category: 'image', files: [{ uri: `${origin}/img/kibo.png`, type: 'image/png' }] },
  });
});

// 1x1 placeholder until the rendered Kibo art is uploaded.
const PNG_1PX = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='),
  (ch) => ch.charCodeAt(0),
);
export const imgRoutes = new Hono<AppEnv>();
imgRoutes.get('/kibo.png', (c) => {
  c.header('content-type', 'image/png');
  c.header('cache-control', 'public, max-age=300');
  return c.body(PNG_1PX);
});
