import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../env';
import { err } from '../lib/errors';
import { formAfterLevelUp, MAX_LEVEL, rebateTier, xpForLevel, type Form } from '../lib/game';
import { mintPet, renamePetOnChain, updatePetAttributes } from '../lib/kibo-nft';
import { getPortfolioMix } from '../lib/solana';
import { solanaTokenPrices } from '../lib/coingecko';
import { parseJson } from '../lib/validate';
import { getPet, petView, requireUserAndPet } from '../lib/store';

export const kiboRoutes = new Hono<AppEnv>();

const zName = z
  .string()
  .trim()
  .min(1)
  .max(20)
  .regex(/^[\p{L}\p{N} '_-]+$/u, 'Use letters, numbers, spaces, - or _');

/** Short-lived KV lock so double taps cannot mint twice or double-level. */
async function withLock<T>(kv: KVNamespace, key: string, fn: () => Promise<T>): Promise<T> {
  const k = `lock:${key}`;
  if (await kv.get(k)) throw err(409, 'IN_PROGRESS', 'Another request for this pet is in progress');
  await kv.put(k, '1', { expirationTtl: 60 });
  try {
    return await fn();
  } finally {
    await kv.delete(k);
  }
}

kiboRoutes.post('/hatch', async (c) => {
  const wallet = c.get('wallet')!;
  const { name } = await parseJson(c, z.object({ name: zName.optional() }));
  return withLock(c.env.KV, `pet:${wallet}`, async () => {
    const { pet } = await requireUserAndPet(c.env, wallet);
    if (pet.asset) throw err(409, 'ALREADY_HATCHED', 'This wallet already has a Kibo');
    const petName = name ?? pet.name;
    const origin = new URL(c.req.url).origin;
    const { asset, signature } = await mintPet(
      c.env,
      wallet,
      { name: petName, level: pet.level, xp: pet.xp, form: pet.form, mood: pet.mood },
      origin,
    );
    const now = Date.now();
    await c.env.DB.prepare(
      'UPDATE pets SET asset = ?1, name = ?2, mint_signature = ?3, last_onchain_sig = ?3, updated_at = ?4 WHERE wallet = ?5',
    )
      .bind(asset, petName, signature, now, wallet)
      .run();
    return c.json({ asset, signature, cluster: 'devnet', explorer: `https://explorer.solana.com/address/${asset}?cluster=devnet` });
  });
});

kiboRoutes.post('/level-up', async (c) => {
  const wallet = c.get('wallet')!;
  return withLock(c.env.KV, `pet:${wallet}`, async () => {
    const { pet } = await requireUserAndPet(c.env, wallet);
    if (pet.level >= MAX_LEVEL) throw err(409, 'MAX_LEVEL', 'Kibo is at max level');
    const need = xpForLevel(pet.level);
    if (pet.xp < need) {
      throw err(409, 'NOT_ENOUGH_XP', `Need ${need} XP to reach level ${pet.level + 1} (have ${pet.xp})`, {
        xp: pet.xp,
        xpForNext: need,
      });
    }
    const level = pet.level + 1;
    const xp = pet.xp - need;
    let form: Form = pet.form;
    if (pet.form === 'baby' && level >= 10) {
      const mix = await getPortfolioMix(c.env, wallet, (m) => solanaTokenPrices(c.env, m));
      form = formAfterLevelUp(pet.form, level, mix);
    }
    let signature: string | null = null;
    if (pet.asset) {
      // On-chain first; only commit to D1 once the attribute update is confirmed.
      ({ signature } = await updatePetAttributes(c.env, pet.asset, { name: pet.name, level, xp, form, mood: 'celebrate' }));
    }
    const now = Date.now();
    // Optimistic concurrency: only apply if level/xp are unchanged since we read them.
    const r = await c.env.DB.prepare(
      `UPDATE pets SET level = ?1, xp = xp - ?2, form = ?3, mood = 'celebrate', last_onchain_sig = COALESCE(?4, last_onchain_sig), updated_at = ?5
       WHERE wallet = ?6 AND level = ?7 AND xp >= ?2`,
    )
      .bind(level, need, form, signature, now, wallet, pet.level)
      .run();
    if (!r.meta.changes) throw err(409, 'CONFLICT', 'Pet changed during level-up, try again');
    const updated = (await getPet(c.env, wallet))!;
    return c.json({
      level,
      signature,
      onchain: !!signature,
      form,
      evolved: form !== pet.form,
      rebateTier: rebateTier(level),
      pet: petView(updated),
    });
  });
});

kiboRoutes.post('/rename', async (c) => {
  const wallet = c.get('wallet')!;
  const { name } = await parseJson(c, z.object({ name: zName }));
  const { pet } = await requireUserAndPet(c.env, wallet);
  let signature: string | null = null;
  if (pet.asset) ({ signature } = await renamePetOnChain(c.env, pet.asset, name));
  await c.env.DB.prepare('UPDATE pets SET name = ?1, updated_at = ?2, last_onchain_sig = COALESCE(?3, last_onchain_sig) WHERE wallet = ?4')
    .bind(name, Date.now(), signature, wallet)
    .run();
  return c.json({ name, signature, onchain: !!signature });
});
