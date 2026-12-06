import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../env';
import { err } from '../lib/errors';
import { parseJson, parseParams, parseQuery, zAddress, zNetwork } from '../lib/validate';

const zItem = z
  .string()
  .trim()
  .regex(/^([1-9A-HJ-NP-Za-km-z]{32,44}|0x[0-9a-fA-F]{40}|[a-z0-9-]{1,80})$/, 'Token address or CoinGecko coin id');
const zId = z.object({ id: z.coerce.number().int().positive() });

// ---------------------------------------------------------------------------
export const watchlistRoutes = new Hono<AppEnv>();
const MAX_WATCHLIST = 200;

watchlistRoutes.get('/', async (c) => {
  const rows = await c.env.DB.prepare('SELECT network, item, created_at FROM watchlist WHERE wallet = ? ORDER BY created_at DESC')
    .bind(c.get('wallet')!)
    .all();
  return c.json({ items: rows.results });
});

watchlistRoutes.post('/', async (c) => {
  const wallet = c.get('wallet')!;
  const { item, network } = await parseJson(c, z.object({ item: zItem, network: zNetwork.default('solana') }));
  const n = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM watchlist WHERE wallet = ?').bind(wallet).first<{ n: number }>();
  if ((n?.n ?? 0) >= MAX_WATCHLIST) throw err(409, 'LIMIT_REACHED', `Watchlist is limited to ${MAX_WATCHLIST} items`);
  await c.env.DB.prepare('INSERT OR IGNORE INTO watchlist (wallet, network, item, created_at) VALUES (?, ?, ?, ?)')
    .bind(wallet, network, item, Date.now())
    .run();
  return c.json({ ok: true, item, network }, 201);
});

watchlistRoutes.delete('/', async (c) => {
  const { item, network } = parseQuery(c, z.object({ item: zItem, network: zNetwork.default('solana') }));
  const r = await c.env.DB.prepare('DELETE FROM watchlist WHERE wallet = ? AND network = ? AND item = ?')
    .bind(c.get('wallet')!, network, item)
    .run();
  if (!r.meta.changes) throw err(404, 'NOT_FOUND', 'Not in watchlist');
  return c.json({ ok: true });
});

// ---------------------------------------------------------------------------
export const addressBookRoutes = new Hono<AppEnv>();
const zLabel = z.string().trim().min(1).max(40);
const MAX_CONTACTS = 500;

addressBookRoutes.get('/', async (c) => {
  const rows = await c.env.DB.prepare(
    'SELECT id, label, address, created_at, updated_at FROM address_book WHERE wallet = ? ORDER BY label COLLATE NOCASE',
  )
    .bind(c.get('wallet')!)
    .all();
  return c.json({ entries: rows.results });
});

addressBookRoutes.post('/', async (c) => {
  const wallet = c.get('wallet')!;
  const { label, address } = await parseJson(c, z.object({ label: zLabel, address: zAddress }));
  const n = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM address_book WHERE wallet = ?').bind(wallet).first<{ n: number }>();
  if ((n?.n ?? 0) >= MAX_CONTACTS) throw err(409, 'LIMIT_REACHED', `Address book is limited to ${MAX_CONTACTS} entries`);
  const now = Date.now();
  const row = await c.env.DB.prepare(
    `INSERT INTO address_book (wallet, label, address, created_at, updated_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(wallet, address) DO NOTHING RETURNING id, label, address, created_at, updated_at`,
  )
    .bind(wallet, label, address, now, now)
    .first();
  if (!row) throw err(409, 'ALREADY_EXISTS', 'This address is already in your address book');
  return c.json(row, 201);
});

addressBookRoutes.patch('/:id', async (c) => {
  const { id } = parseParams(c, zId);
  const body = await parseJson(
    c,
    z.object({ label: zLabel.optional(), address: zAddress.optional() }).refine((b) => b.label || b.address, 'Nothing to update'),
  );
  let row;
  try {
    row = await c.env.DB.prepare(
      `UPDATE address_book SET label = COALESCE(?, label), address = COALESCE(?, address), updated_at = ?
       WHERE id = ? AND wallet = ? RETURNING id, label, address, created_at, updated_at`,
    )
      .bind(body.label ?? null, body.address ?? null, Date.now(), id, c.get('wallet')!)
      .first();
  } catch (e) {
    if (String(e).includes('UNIQUE')) throw err(409, 'ALREADY_EXISTS', 'This address is already in your address book');
    throw e;
  }
  if (!row) throw err(404, 'NOT_FOUND', 'Entry not found');
  return c.json(row);
});

addressBookRoutes.delete('/:id', async (c) => {
  const { id } = parseParams(c, zId);
  const r = await c.env.DB.prepare('DELETE FROM address_book WHERE id = ? AND wallet = ?').bind(id, c.get('wallet')!).run();
  if (!r.meta.changes) throw err(404, 'NOT_FOUND', 'Entry not found');
  return c.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Alerts: stored now; evaluation + Expo Push delivery is a TODO in the cron handler.
export const alertRoutes = new Hono<AppEnv>();
const MAX_ALERTS = 50;

alertRoutes.get('/', async (c) => {
  const rows = await c.env.DB.prepare('SELECT * FROM alerts WHERE wallet = ? ORDER BY created_at DESC').bind(c.get('wallet')!).all();
  return c.json({ alerts: rows.results, delivery: 'TODO (Expo Push)' });
});

alertRoutes.post('/', async (c) => {
  const wallet = c.get('wallet')!;
  const body = await parseJson(
    c,
    z.object({
      kind: z.enum(['price_above', 'price_below', 'change_pct']),
      network: zNetwork.default('solana'),
      address: zItem,
      threshold: z.number().finite().positive().max(1e12),
    }),
  );
  const n = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM alerts WHERE wallet = ?').bind(wallet).first<{ n: number }>();
  if ((n?.n ?? 0) >= MAX_ALERTS) throw err(409, 'LIMIT_REACHED', `Max ${MAX_ALERTS} alerts`);
  const row = await c.env.DB.prepare(
    'INSERT INTO alerts (wallet, kind, network, address, threshold, created_at) VALUES (?, ?, ?, ?, ?, ?) RETURNING *',
  )
    .bind(wallet, body.kind, body.network, body.address, body.threshold, Date.now())
    .first();
  return c.json(row, 201);
});

alertRoutes.delete('/:id', async (c) => {
  const { id } = parseParams(c, zId);
  const r = await c.env.DB.prepare('DELETE FROM alerts WHERE id = ? AND wallet = ?').bind(id, c.get('wallet')!).run();
  if (!r.meta.changes) throw err(404, 'NOT_FOUND', 'Alert not found');
  return c.json({ ok: true });
});

// ---------------------------------------------------------------------------
export const pushRoutes = new Hono<AppEnv>();

pushRoutes.post('/register', async (c) => {
  const wallet = c.get('wallet')!;
  const { token, platform } = await parseJson(
    c,
    z.object({
      token: z
        .string()
        .trim()
        .min(10)
        .max(256)
        .regex(/^(ExponentPushToken\[[^\]]+\]|ExpoPushToken\[[^\]]+\]|[A-Za-z0-9:_-]+)$/, 'Invalid push token'),
      platform: z.enum(['android', 'ios']).default('android'),
    }),
  );
  const now = Date.now();
  await c.env.DB.prepare(
    `INSERT INTO push_tokens (token, wallet, platform, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?4)
     ON CONFLICT(token) DO UPDATE SET wallet = ?2, platform = ?3, updated_at = ?4`,
  )
    .bind(token, wallet, platform, now)
    .run();
  return c.json({ ok: true });
});
