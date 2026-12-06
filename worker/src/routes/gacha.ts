import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv, Env } from '../env';
import { err } from '../lib/errors';
import { DUPLICATE_BITES, GACHA_ITEMS, PACKS, Pack, Prize, resetsPity, rollPull, Tier, TIERS } from '../lib/gacha';
import { authorityAddress, authorityUmi } from '../lib/kibo-nft';
import { fetchParsedTransaction, verifySolPayment, verifyTokenPayment } from '../lib/solana';
import { mintRewardTokens } from '../lib/spl';
import { addBites, bitesBalance, requireUserAndPet } from '../lib/store';
import { utcDay } from '../lib/time';
import { parseJson } from '../lib/validate';
import { KIBO_DECIMALS } from './shop';

const rand = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
const dayStart = (now: number) => Date.parse(`${utcDay(now)}T00:00:00Z`);
// If a KIBO payout can't be sent (authority not funded), the prize is paid in Bites instead at this rate.
const KIBO_TO_BITES = 20;

function payTo(env: Env) {
  const treasury = authorityAddress(env);
  return {
    treasury,
    kibo: !!(treasury && env.KIBO_TOKEN_MINT && env.CLUSTER === 'devnet'),
    sol: !!(treasury && env.CLUSTER === 'devnet'),
    mint: env.KIBO_TOKEN_MINT ?? null,
  };
}

async function sincePity(env: Env, wallet: string, pack: Pack) {
  const tiers = TIERS.filter((t) => resetsPity(pack, t));
  const marks = tiers.map(() => '?').join(',');
  const r = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM gacha_pulls WHERE wallet = ?1 AND pack_id = ?2 AND status = 'done'
     AND id > COALESCE((SELECT MAX(id) FROM gacha_pulls WHERE wallet = ?1 AND pack_id = ?2 AND status = 'done' AND tier IN (${marks})), 0)`,
  )
    .bind(wallet, pack.id, ...tiers)
    .first<{ n: number }>();
  return r?.n ?? 0;
}

async function pullsToday(env: Env, wallet: string, packId: string, now: number) {
  const r = await env.DB.prepare('SELECT COUNT(*) AS n FROM gacha_pulls WHERE wallet = ? AND pack_id = ? AND created_at >= ?')
    .bind(wallet, packId, dayStart(now))
    .first<{ n: number }>();
  return r?.n ?? 0;
}

export const gachaRoutes = new Hono<AppEnv>();

gachaRoutes.get('/', async (c) => {
  const wallet = c.get('wallet')!;
  const now = Date.now();
  const { pet } = await requireUserAndPet(c.env, wallet);
  const pay = payTo(c.env);
  const packs = await Promise.all(
    PACKS.map(async (p) => ({
      ...p,
      available: p.currency === 'bites' || (p.currency === 'kibo' ? pay.kibo : pay.sol),
      today: await pullsToday(c.env, wallet, p.id, now),
      sincePity: await sincePity(c.env, wallet, p),
    })),
  );
  const recent = await c.env.DB.prepare(
    "SELECT pack_id, tier, prize, pity, created_at FROM gacha_pulls WHERE wallet = ? AND status = 'done' ORDER BY id DESC LIMIT 12",
  )
    .bind(wallet)
    .all<{ pack_id: string; tier: Tier; prize: string; pity: number; created_at: number }>();
  return c.json({
    packs,
    items: GACHA_ITEMS,
    duplicateBites: DUPLICATE_BITES,
    level: pet.level,
    bites: await bitesBalance(c.env, wallet),
    pay: { treasury: pay.treasury, mint: pay.mint, decimals: KIBO_DECIMALS, cluster: 'devnet' },
    recent: recent.results.map((r) => ({ pack: r.pack_id, tier: r.tier, prize: JSON.parse(r.prize ?? 'null'), pity: !!r.pity, at: r.created_at })),
  });
});

gachaRoutes.post('/open', async (c) => {
  const wallet = c.get('wallet')!;
  const env = c.env;
  const { packId, signature } = await parseJson(
    c,
    z.object({ packId: z.enum(['pouch', 'chest', 'vault']), signature: z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{64,90}$/).optional() }),
  );
  const pack = PACKS.find((p) => p.id === packId)!;
  const now = Date.now();
  const { pet } = await requireUserAndPet(env, wallet);
  if (pet.level < pack.minLevel) throw err(409, 'LEVEL_TOO_LOW', `Reach level ${pack.minLevel} to open this pack`);
  const pay = payTo(env);
  if (pack.currency === 'kibo' && !pay.kibo) throw err(503, 'KIBO_NOT_READY', 'KIBO payments are not set up on this server');
  if (pack.currency === 'sol' && !pay.sol) throw err(503, 'SOL_NOT_READY', 'SOL packs are devnet-only and not set up');
  if (pack.currency !== 'bites' && !signature) throw err(400, 'PAYMENT_REQUIRED', 'Send the payment first, then open with its signature');

  // On-chain payments are checked BEFORE reserving, so a bad signature never uses up a daily slot.
  let paidAmount = '';
  if (pack.currency !== 'bites') {
    const tx = await fetchParsedTransaction(env.RPC_DEVNET, signature!).catch(() => null);
    const check =
      pack.currency === 'kibo'
        ? verifyTokenPayment(tx, { wallet, treasury: pay.treasury!, mint: env.KIBO_TOKEN_MINT!, minRaw: BigInt(Math.round(pack.price * 10 ** KIBO_DECIMALS)) }, now)
        : verifySolPayment(tx, { wallet, treasury: pay.treasury!, minLamports: BigInt(Math.round(pack.price * 1e9)) }, now);
    if (!check.ok) throw err(409, 'PAYMENT_INVALID', check.reason);
    paidAmount = check.amount;
  }

  // 1) reserve a pull (single statement: the daily limit can't be raced)
  const slot = await env.DB.prepare(
    `INSERT INTO gacha_pulls (wallet, pack_id, status, created_at)
     SELECT ?1, ?2, 'pending', ?3
     WHERE (SELECT COUNT(*) FROM gacha_pulls WHERE wallet = ?1 AND pack_id = ?2 AND created_at >= ?4) < ?5`,
  )
    .bind(wallet, pack.id, now, dayStart(now), pack.perDay)
    .run();
  if (!slot.meta.changes) throw err(429, 'DAILY_LIMIT', `You’ve opened ${pack.perDay} of these today. Come back tomorrow!`);
  const pullId = Number(slot.meta.last_row_id);
  const drop = () => env.DB.prepare('DELETE FROM gacha_pulls WHERE id = ?').bind(pullId).run();

  // 2) take payment
  let payment: string;
  if (pack.currency === 'bites') {
    payment = `gacha:${pullId}`;
    const debit = await env.DB.prepare(
      `INSERT INTO bites_ledger (wallet, delta, reason, ref, created_at)
       SELECT ?1, ?2, 'gacha', ?3, ?4
       WHERE (SELECT COALESCE(SUM(delta), 0) FROM bites_ledger WHERE wallet = ?1) >= ?5`,
    )
      .bind(wallet, -pack.price, payment, now, pack.price)
      .run();
    if (!debit.meta.changes) {
      await drop();
      throw err(409, 'NOT_ENOUGH_BITES', `Costs ${pack.price} Bites`);
    }
  } else {
    payment = signature!;
    // shared ledger of used payment signatures (shop + gacha): one transfer pays for one thing
    const used = await env.DB.prepare('INSERT OR IGNORE INTO kibo_payments (signature, wallet, item_id, amount, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(signature, wallet, `gacha:${pack.id}`, paidAmount, now)
      .run();
    if (!used.meta.changes) {
      await drop();
      throw err(409, 'PAYMENT_USED', 'This payment was already used');
    }
  }

  // 3) roll + deliver (once paid, the pull always completes; KIBO falls back to Bites if it can't be sent)
  const roll = rollPull(pack, await sincePity(env, wallet, pack), rand);
  let prize: Prize = roll.prize;
  let duplicate: { itemId: string; bites: number } | null = null;
  let fallback = false;
  let payout: string | null = null;
  if (prize.type === 'outfit') {
    const own = await env.DB.prepare('INSERT OR IGNORE INTO items_owned (wallet, item_id, acquired_at) VALUES (?, ?, ?)').bind(wallet, prize.itemId, now).run();
    if (!own.meta.changes) {
      const bites = DUPLICATE_BITES[roll.tier as Exclude<Tier, 'common'>] ?? 100;
      duplicate = { itemId: prize.itemId, bites };
      await addBites(env, wallet, bites, 'gacha-dup', `gacha:${pullId}:dup`, now);
    }
  } else if (prize.type === 'bites') {
    await addBites(env, wallet, prize.amount, 'gacha', `gacha:${pullId}:win`, now);
  } else {
    try {
      if (!env.KIBO_TOKEN_MINT || env.CLUSTER !== 'devnet') throw new Error('no token');
      const { umi } = await authorityUmi(env);
      payout = await mintRewardTokens(umi, wallet, env.KIBO_TOKEN_MINT, BigInt(prize.amount) * 10n ** BigInt(KIBO_DECIMALS));
    } catch {
      fallback = true;
      await addBites(env, wallet, prize.amount * KIBO_TO_BITES, 'gacha', `gacha:${pullId}:win`, now);
    }
  }
  await env.DB.prepare("UPDATE gacha_pulls SET status = 'done', tier = ?, prize = ?, pity = ?, payment = ?, signature = ? WHERE id = ?")
    .bind(roll.tier, JSON.stringify(prize), roll.pity ? 1 : 0, payment, payout, pullId)
    .run();

  return c.json({
    tier: roll.tier,
    prize,
    pity: roll.pity,
    duplicate,
    fallback: fallback ? { bites: (prize as { amount: number }).amount * KIBO_TO_BITES } : null,
    payout,
    pack: { id: pack.id, today: await pullsToday(env, wallet, pack.id, now), sincePity: await sincePity(env, wallet, pack) },
    bites: await bitesBalance(env, wallet),
  });
});
