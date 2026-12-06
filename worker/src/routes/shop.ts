import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../env';
import { err } from '../lib/errors';
import { authorityAddress } from '../lib/kibo-nft';
import { fetchParsedTransaction, verifyTokenPayment } from '../lib/solana';
import { bitesBalance, requireUserAndPet } from '../lib/store';
import { parseJson } from '../lib/validate';

// Outfit shop. Prices are authoritative here; the app only draws the 3D pieces and shows these numbers.
// Most items cost Bites (earned in-game). Premium pieces cost devnet $KIBO, paid by the user's own wallet
// to the Kibo authority (treasury) and verified on-chain before the item is granted.
export type Slot = 'head' | 'face' | 'neck' | 'back';
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';
export interface ShopItem {
  id: string;
  name: string;
  slot: Slot;
  category: string;
  price: number;
  currency: 'bites' | 'kibo' | 'gacha'; // 'gacha' items can't be bought, only won
  rarity: Rarity;
  minLevel: number;
}

export const SLOTS: Slot[] = ['head', 'face', 'neck', 'back'];
export const KIBO_DECIMALS = 6;

// Product categories (what the shop filters by). Independent of slots: a category can span slots (bows sit on
// the head or the neck). New categories added here show up in the app without an app update (name is the fallback label).
export const CATEGORIES: { id: string; name: string }[] = [
  { id: 'hats', name: 'Hats' },
  { id: 'crowns', name: 'Crowns & halos' },
  { id: 'bows', name: 'Bows' },
  { id: 'eyewear', name: 'Eyewear' },
  { id: 'jewelry', name: 'Jewelry' },
  { id: 'scarves', name: 'Scarves' },
  { id: 'wings', name: 'Wings' },
  { id: 'capes', name: 'Capes' },
  { id: 'bags', name: 'Bags' },
  { id: 'gadgets', name: 'Gadgets' },
];

export const SHOP: ShopItem[] = [
  // head
  { id: 'ribbon-bow', name: 'Satin ribbon bow', slot: 'head', category: 'bows', price: 150, currency: 'bites', rarity: 'common', minLevel: 1 },
  { id: 'star-beanie', name: 'Star knit beanie', slot: 'head', category: 'hats', price: 350, currency: 'bites', rarity: 'common', minLevel: 1 },
  { id: 'flower-crown', name: 'Spring flower crown', slot: 'head', category: 'crowns', price: 600, currency: 'bites', rarity: 'rare', minLevel: 1 },
  { id: 'top-hat', name: 'Midnight top hat', slot: 'head', category: 'hats', price: 900, currency: 'bites', rarity: 'epic', minLevel: 2 },
  { id: 'golden-halo', name: 'Golden halo', slot: 'head', category: 'crowns', price: 60, currency: 'kibo', rarity: 'epic', minLevel: 1 },
  { id: 'gold-crown', name: 'Royal crown', slot: 'head', category: 'crowns', price: 120, currency: 'kibo', rarity: 'legendary', minLevel: 3 },
  // face
  { id: 'round-glasses', name: 'Gold round glasses', slot: 'face', category: 'eyewear', price: 300, currency: 'bites', rarity: 'common', minLevel: 1 },
  { id: 'heart-shades', name: 'Heart sunglasses', slot: 'face', category: 'eyewear', price: 450, currency: 'bites', rarity: 'rare', minLevel: 1 },
  { id: 'aviators', name: 'Gold aviators', slot: 'face', category: 'eyewear', price: 800, currency: 'bites', rarity: 'epic', minLevel: 2 },
  { id: 'gold-monocle', name: 'Gentleman’s monocle', slot: 'face', category: 'eyewear', price: 40, currency: 'kibo', rarity: 'epic', minLevel: 1 },
  // neck
  { id: 'knit-scarf', name: 'Cosy knit scarf', slot: 'neck', category: 'scarves', price: 200, currency: 'bites', rarity: 'common', minLevel: 1 },
  { id: 'velvet-bowtie', name: 'Velvet bow tie', slot: 'neck', category: 'bows', price: 250, currency: 'bites', rarity: 'common', minLevel: 1 },
  { id: 'pearl-necklace', name: 'Pearl necklace', slot: 'neck', category: 'jewelry', price: 1000, currency: 'bites', rarity: 'epic', minLevel: 2 },
  { id: 'diamond-chain', name: 'Diamond chain', slot: 'neck', category: 'jewelry', price: 100, currency: 'kibo', rarity: 'legendary', minLevel: 1 },
  // back
  { id: 'tiny-backpack', name: 'Tiny backpack', slot: 'back', category: 'bags', price: 500, currency: 'bites', rarity: 'common', minLevel: 1 },
  { id: 'fairy-wings', name: 'Fairy wings', slot: 'back', category: 'wings', price: 850, currency: 'bites', rarity: 'rare', minLevel: 1 },
  { id: 'royal-cape', name: 'Royal velvet cape', slot: 'back', category: 'capes', price: 1400, currency: 'bites', rarity: 'epic', minLevel: 3 },
  { id: 'angel-wings', name: 'Angel wings', slot: 'back', category: 'wings', price: 150, currency: 'kibo', rarity: 'legendary', minLevel: 1 },
  // gacha-only (won from packs; see lib/gacha.ts)
  { id: 'bunny-ears', name: 'Bunny ears', slot: 'head', category: 'hats', price: 0, currency: 'gacha', rarity: 'rare', minLevel: 1 },
  { id: 'star-shades', name: 'Star sunglasses', slot: 'face', category: 'eyewear', price: 0, currency: 'gacha', rarity: 'rare', minLevel: 1 },
  { id: 'gold-medal', name: 'Champion medal', slot: 'neck', category: 'jewelry', price: 0, currency: 'gacha', rarity: 'epic', minLevel: 1 },
  { id: 'rocket-jetpack', name: 'Rocket jetpack', slot: 'back', category: 'gadgets', price: 0, currency: 'gacha', rarity: 'epic', minLevel: 1 },
  { id: 'galaxy-crown', name: 'Galaxy crown', slot: 'head', category: 'crowns', price: 0, currency: 'gacha', rarity: 'legendary', minLevel: 1 },
  { id: 'dragon-wings', name: 'Dragon wings', slot: 'back', category: 'wings', price: 0, currency: 'gacha', rarity: 'legendary', minLevel: 1 },
];

export const bitesRoutes = new Hono<AppEnv>();

bitesRoutes.get('/', async (c) => {
  const wallet = c.get('wallet')!;
  const [balance, rows] = await Promise.all([
    bitesBalance(c.env, wallet),
    c.env.DB.prepare('SELECT delta, reason, ref, created_at FROM bites_ledger WHERE wallet = ? ORDER BY id DESC LIMIT 50')
      .bind(wallet)
      .all(),
  ]);
  return c.json({ balance, history: rows.results });
});

export async function equippedOutfit(env: AppEnv['Bindings'], wallet: string): Promise<Partial<Record<Slot, string>>> {
  const rows = await env.DB.prepare('SELECT slot, item_id FROM outfit_equipped WHERE wallet = ?').bind(wallet).all<{ slot: Slot; item_id: string }>();
  return Object.fromEntries(rows.results.map((r) => [r.slot, r.item_id]));
}

export const shopRoutes = new Hono<AppEnv>();

shopRoutes.get('/', async (c) => {
  const wallet = c.get('wallet')!;
  const [owned, equipped, balance, { pet }] = await Promise.all([
    c.env.DB.prepare('SELECT item_id, asset, acquired_at FROM items_owned WHERE wallet = ?')
      .bind(wallet)
      .all<{ item_id: string; asset: string | null; acquired_at: number }>(),
    equippedOutfit(c.env, wallet),
    bitesBalance(c.env, wallet),
    requireUserAndPet(c.env, wallet),
  ]);
  const ownedSet = new Set(owned.results.map((r) => r.item_id));
  const treasury = authorityAddress(c.env);
  const kiboReady = !!(treasury && c.env.KIBO_TOKEN_MINT && c.env.CLUSTER === 'devnet');
  return c.json({
    items: SHOP.map((i) => ({ ...i, owned: ownedSet.has(i.id) })),
    categories: CATEGORIES.filter((c) => SHOP.some((i) => i.category === c.id)),
    slots: SLOTS,
    owned: owned.results,
    equipped,
    bites: balance,
    level: pet.level,
    // where premium ($KIBO) items are paid; null when the devnet token / authority isn't set up
    kiboPay: kiboReady ? { treasury, mint: c.env.KIBO_TOKEN_MINT, decimals: KIBO_DECIMALS, cluster: 'devnet' } : null,
  });
});

shopRoutes.post('/buy', async (c) => {
  const wallet = c.get('wallet')!;
  const { itemId, signature } = await parseJson(
    c,
    z.object({ itemId: z.string().regex(/^[a-z0-9-]{1,40}$/), signature: z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{64,90}$/).optional() }),
  );
  const item = SHOP.find((i) => i.id === itemId);
  if (!item) throw err(404, 'ITEM_NOT_FOUND', 'Unknown item');
  if (item.currency === 'gacha') throw err(409, 'GACHA_ONLY', 'This item can only be won from a gacha pack');
  const { pet } = await requireUserAndPet(c.env, wallet);
  if (pet.level < item.minLevel) throw err(409, 'LEVEL_TOO_LOW', `Requires level ${item.minLevel}`);
  const now = Date.now();

  if (item.currency === 'kibo') {
    const treasury = authorityAddress(c.env);
    const mint = c.env.KIBO_TOKEN_MINT;
    if (!treasury || !mint || c.env.CLUSTER !== 'devnet') throw err(503, 'KIBO_NOT_READY', '$KIBO payments are not set up on this server');
    if (!signature) throw err(400, 'PAYMENT_REQUIRED', `Send ${item.price} KIBO first, then confirm with the transaction signature`);
    const owned = await c.env.DB.prepare('SELECT 1 FROM items_owned WHERE wallet = ? AND item_id = ?').bind(wallet, item.id).first();
    if (owned) throw err(409, 'ALREADY_OWNED', 'You already own this item');
    const minRaw = BigInt(item.price) * 10n ** BigInt(KIBO_DECIMALS);
    const tx = await fetchParsedTransaction(c.env.RPC_DEVNET, signature).catch(() => null);
    const check = verifyTokenPayment(tx, { wallet, treasury, mint, minRaw }, now);
    if (!check.ok) throw err(409, 'PAYMENT_INVALID', check.reason);
    // The signature row is the guard: one payment buys one item, even if the request is replayed.
    const pay = await c.env.DB.prepare('INSERT OR IGNORE INTO kibo_payments (signature, wallet, item_id, amount, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(signature, wallet, item.id, check.amount, now)
      .run();
    if (!pay.meta.changes) throw err(409, 'PAYMENT_USED', 'This payment was already used');
    await c.env.DB.prepare('INSERT OR IGNORE INTO items_owned (wallet, item_id, acquired_at) VALUES (?, ?, ?)').bind(wallet, item.id, now).run();
    return c.json({ bought: true, item, balance: await bitesBalance(c.env, wallet), paid: { kibo: item.price, signature }, nft: null, nftStatus: 'TODO' });
  }

  // Ownership row first (PK guards double-buy), then an atomic conditional debit.
  const own = await c.env.DB.prepare('INSERT OR IGNORE INTO items_owned (wallet, item_id, acquired_at) VALUES (?, ?, ?)')
    .bind(wallet, item.id, now)
    .run();
  if (!own.meta.changes) throw err(409, 'ALREADY_OWNED', 'You already own this item');
  const debit = await c.env.DB.prepare(
    `INSERT INTO bites_ledger (wallet, delta, reason, ref, created_at)
     SELECT ?1, ?2, 'shop', ?3, ?4
     WHERE (SELECT COALESCE(SUM(delta), 0) FROM bites_ledger WHERE wallet = ?1) >= ?5`,
  )
    .bind(wallet, -item.price, `${wallet}:${item.id}`, now, item.price)
    .run();
  if (!debit.meta.changes) {
    await c.env.DB.prepare('DELETE FROM items_owned WHERE wallet = ? AND item_id = ?').bind(wallet, item.id).run();
    throw err(409, 'NOT_ENOUGH_BITES', `Costs ${item.price} Bites`);
  }
  // TODO(accessory NFTs): mint a devnet Core asset for the accessory with the Kibo authority and store
  // its address in items_owned.asset. Off-chain ownership in D1 is authoritative until then.
  return c.json({ bought: true, item, balance: await bitesBalance(c.env, wallet), nft: null, nftStatus: 'TODO' });
});

/** Put an owned item on (itemId) or take a slot off (itemId: null). */
shopRoutes.post('/equip', async (c) => {
  const wallet = c.get('wallet')!;
  const { slot, itemId } = await parseJson(
    c,
    z.object({ slot: z.enum(SLOTS as [Slot, ...Slot[]]), itemId: z.string().regex(/^[a-z0-9-]{1,40}$/).nullable() }),
  );
  if (itemId == null) {
    await c.env.DB.prepare('DELETE FROM outfit_equipped WHERE wallet = ? AND slot = ?').bind(wallet, slot).run();
  } else {
    const item = SHOP.find((i) => i.id === itemId);
    if (!item) throw err(404, 'ITEM_NOT_FOUND', 'Unknown item');
    if (item.slot !== slot) throw err(400, 'WRONG_SLOT', `${item.name} goes in the ${item.slot} slot`);
    const owned = await c.env.DB.prepare('SELECT 1 FROM items_owned WHERE wallet = ? AND item_id = ?').bind(wallet, itemId).first();
    if (!owned) throw err(409, 'NOT_OWNED', 'Buy this item first');
    await c.env.DB.prepare(
      `INSERT INTO outfit_equipped (wallet, slot, item_id, updated_at) VALUES (?1, ?2, ?3, ?4)
       ON CONFLICT(wallet, slot) DO UPDATE SET item_id = ?3, updated_at = ?4`,
    )
      .bind(wallet, slot, itemId, Date.now())
      .run();
  }
  return c.json({ equipped: await equippedOutfit(c.env, wallet) });
});
