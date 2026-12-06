import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createHarness, json, login, newWallet, type Harness } from './helpers';
import { scheduled } from '../src/index';
import { xpForLevel } from '../src/lib/game';

let h: Harness;
beforeAll(async () => {
  h = await createHarness();
});
afterAll(async () => {
  await h?.dispose();
});
beforeEach(() => h.stub(null));

const MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const MINT2 = 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB';
const POOL = '58oQChx4yWmvKdwLLZzBi4ChoCc2fqCUWBkwMihLYQo2';
const body = async (r: Response) => (await r.json()) as any;

describe('/me', () => {
  it('returns user, pet, bites, streak, rebate tier', async () => {
    const { token, wallet } = await login(h);
    const r = await h.call('GET', '/me', { token });
    expect(r.status).toBe(200);
    const b = await body(r);
    expect(b.user.wallet).toBe(wallet.address);
    expect(b.pet).toMatchObject({ asset: null, level: 1, xp: 0, xpForNext: 100, form: 'baby', hatched: false });
    expect(b.pet.moodInputs).toBeDefined();
    expect(b).toMatchObject({ bites: 0, streak: 0, rebateTier: 0 });
  });
});

describe('XP', () => {
  it('check-in once per UTC day with streak multiplier', async () => {
    const { token, wallet } = await login(h);
    const r1 = await h.call('POST', '/xp/checkin', { token });
    expect(r1.status).toBe(200);
    expect(await body(r1)).toMatchObject({ credited: true, xp: 20, streak: 1, multiplier: 1, bites: 10 });
    const r2 = await h.call('POST', '/xp/checkin', { token });
    expect(r2.status).toBe(409);
    expect((await body(r2)).error.code).toBe('ALREADY_CHECKED_IN');

    // Simulate a 5-day streak ending yesterday: next check-in is day 6 -> x1.5
    const yesterday = new Date(Date.now() - 86400e3).toISOString().slice(0, 10);
    await h.env.DB.prepare('UPDATE users SET streak = 5, last_checkin_day = ? WHERE wallet = ?').bind(yesterday, wallet.address).run();
    await h.env.DB.prepare("DELETE FROM xp_events WHERE source = 'checkin' AND wallet = ?").bind(wallet.address).run();
    const r3 = await h.call('POST', '/xp/checkin', { token });
    expect(await body(r3)).toMatchObject({ xp: 30, streak: 6, multiplier: 1.5 });
  });

  it('scan: unique mints, max 5 per day', async () => {
    const { token } = await login(h);
    const mints = [MINT, MINT2, POOL, 'So11111111111111111111111111111111111111112', 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', 'jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL'];
    expect((await h.call('POST', '/xp/scan', { token, body: { mint: MINT } })).status).toBe(200);
    const dup = await h.call('POST', '/xp/scan', { token, body: { mint: MINT } });
    expect((await body(dup)).error.code).toBe('ALREADY_CREDITED');
    for (const m of mints.slice(1, 5)) expect((await h.call('POST', '/xp/scan', { token, body: { mint: m } })).status).toBe(200);
    const sixth = await h.call('POST', '/xp/scan', { token, body: { mint: mints[5] } });
    expect(sixth.status).toBe(409);
    expect((await body(sixth)).error.code).toBe('DAILY_CAP_REACHED');
    const bad = await h.call('POST', '/xp/scan', { token, body: { mint: 'xyz' } });
    expect(bad.status).toBe(400);
  });

  it('skip: only after a caution/high /risk verdict, once per mint', async () => {
    const { token } = await login(h);
    const no = await h.call('POST', '/xp/skip', { token, body: { mint: MINT } });
    expect((await body(no)).error.code).toBe('NOT_RISKY');

    h.stub((url) => {
      if (url.endsWith(`/tokens/${MINT}/info`))
        return json({ data: { attributes: { mint_authority: 'SomeAuthority', freeze_authority: 'no', holders: { count: 900, distribution_percentage: { top_10: '72' } } } } });
      if (url.includes(`/tokens/${MINT}?include=top_pools`))
        return json({ data: { attributes: { name: 'Rug', symbol: 'RUG' } }, included: [{ type: 'pool', attributes: { reserve_in_usd: '50000', pool_created_at: '2026-01-01T00:00:00Z', transactions: { h1: { buys: 32, sells: 68 } } } }] });
    });
    const risk = await h.call('GET', `/risk/${MINT}`, { token });
    expect(risk.status).toBe(200);
    const rb = await body(risk);
    expect(rb.level).toBe('high');
    expect(rb.flags[0].title).toBeTypeOf('string');
    expect(rb.flags.map((f: any) => f.title)).toContain('Creator can still mint more');

    const ok = await h.call('POST', '/xp/skip', { token, body: { mint: MINT } });
    expect(ok.status).toBe(200);
    expect(await body(ok)).toMatchObject({ credited: true, xp: 25, verdict: 'high' });
    const again = await h.call('POST', '/xp/skip', { token, body: { mint: MINT } });
    expect((await body(again)).error.code).toBe('ALREADY_CREDITED');
  });

  it('transfer: verifies the devnet tx and credits once', async () => {
    const { token, wallet } = await login(h);
    const sig = '5'.repeat(88);
    const mkTx = (payer: string) => ({
      jsonrpc: '2.0',
      id: 1,
      result: {
        slot: 1,
        blockTime: Math.floor(Date.now() / 1000) - 30,
        meta: { err: null, innerInstructions: [] },
        transaction: {
          signatures: [sig],
          message: {
            accountKeys: [{ pubkey: payer, signer: true, writable: true }],
            instructions: [{ program: 'system', programId: '11111111111111111111111111111111', parsed: { type: 'transfer', info: { source: payer, destination: MINT2, lamports: 2_000_000 } } }],
          },
        },
      },
    });
    let payer = newWallet().address; // someone else first
    h.stub((url, init) => {
      if (url === h.env.RPC_DEVNET) {
        const req = JSON.parse(String(init!.body));
        if (req.method === 'getTransaction') return json({ ...mkTx(payer), id: req.id });
      }
    });
    const notMine = await h.call('POST', '/xp/transfer', { token, body: { signature: sig } });
    expect(notMine.status).toBe(400);
    expect((await body(notMine)).error).toMatchObject({ code: 'TX_NOT_ELIGIBLE', message: 'Fee payer is not your wallet' });

    payer = wallet.address;
    const ok = await h.call('POST', '/xp/transfer', { token, body: { signature: sig } });
    expect(ok.status).toBe(200);
    expect(await body(ok)).toMatchObject({ credited: true, xp: 20, kind: 'sol' });
    const dup = await h.call('POST', '/xp/transfer', { token, body: { signature: sig } });
    expect((await body(dup)).error.code).toBe('ALREADY_CREDITED');
  });
});

describe('quests, guesses, bites, shop', () => {
  it('quests show progress and claim once', async () => {
    const { token } = await login(h);
    await h.call('GET', '/me', { token }); // visit
    const q = await body(await h.call('GET', '/quests', { token }));
    const visit = q.quests.find((x: any) => x.id === 'visit');
    expect(visit).toMatchObject({ complete: true, claimed: false });
    expect(q.quests.find((x: any) => x.id === 'scan')).toMatchObject({ complete: false });
    expect(q.quests.map((x: any) => x.id)).toEqual(['visit', 'guess', 'trade', 'scan', 'hold-week']);

    const c1 = await h.call('POST', '/quests/visit/claim', { token });
    expect(await body(c1)).toMatchObject({ claimed: true, xp: 11, bites: 20 }); // 10 XP +10% because visiting fed Kibo to 70% (full)
    const c2 = await h.call('POST', '/quests/visit/claim', { token });
    expect((await body(c2)).error.code).toBe('ALREADY_CLAIMED');
    const c3 = await h.call('POST', '/quests/scan/claim', { token });
    expect((await body(c3)).error.code).toBe('QUEST_INCOMPLETE');
    expect((await h.call('POST', '/quests/nope/claim', { token })).status).toBe(404);
    expect((await body(await h.call('GET', '/bites', { token }))).balance).toBe(20);
  });

  it('candle guess: max 3/day, cron resolves after 1h with +30 XP', async () => {
    const { token, wallet } = await login(h);
    let close = 100;
    h.stub((url) => {
      if (url.includes(`/pools/${POOL}/ohlcv/minute`))
        return json({ data: { attributes: { ohlcv_list: [[Math.floor(Date.now() / 1000), 1, 1, 1, close, 1]] } } });
    });
    const g = await h.call('POST', '/guess', { token, body: { network: 'solana', pool: POOL, symbol: 'SOL', direction: 'up' } });
    expect(g.status).toBe(200);
    const gb = await body(g);
    expect(gb).toMatchObject({ startPrice: 100, status: 'pending' });
    for (let i = 0; i < 2; i++)
      expect((await h.call('POST', '/guess', { token, body: { pool: POOL, symbol: 'SOL', direction: 'down' } })).status).toBe(200);
    const fourth = await h.call('POST', '/guess', { token, body: { pool: POOL, symbol: 'SOL', direction: 'up' } });
    expect((await body(fourth)).error.code).toBe('DAILY_CAP_REACHED');

    // Not resolved before 1h.
    expect((await scheduled(h.env)).resolved).toBe(0);
    await h.env.DB.prepare('UPDATE guesses SET created_at = created_at - 3700000 WHERE wallet = ?').bind(wallet.address).run();
    close = 120; // price went up (KV cache bypassed by clearing it)
    const keys = await h.env.KV.list({ prefix: 'cg:' });
    for (const k of keys.keys) await h.env.KV.delete(k.name);
    const res = await scheduled(h.env);
    expect(res.resolved).toBe(3);
    const list = await body(await h.call('GET', '/guesses', { token }));
    expect(list.guesses.map((x: any) => x.status).sort()).toEqual(['lost', 'lost', 'won']);
    const me = await body(await h.call('GET', '/me', { token }));
    expect(me.pet.xpTotal).toBe(30);
  });

  it('shop: buy deducts bites, prevents double-buy and overspend', async () => {
    const { token, wallet } = await login(h);
    const shop = await body(await h.call('GET', '/shop', { token }));
    expect(shop.items.length).toBeGreaterThan(3);
    const poor = await h.call('POST', '/shop/buy', { token, body: { itemId: 'ribbon-bow' } });
    expect((await body(poor)).error.code).toBe('NOT_ENOUGH_BITES');
    await h.env.DB.prepare("INSERT INTO bites_ledger (wallet, delta, reason, ref, created_at) VALUES (?, 300, 'test', 'grant', 0)").bind(wallet.address).run();
    const ok = await h.call('POST', '/shop/buy', { token, body: { itemId: 'ribbon-bow' } });
    expect(await body(ok)).toMatchObject({ bought: true, balance: 150, nftStatus: 'TODO' });
    const dup = await h.call('POST', '/shop/buy', { token, body: { itemId: 'ribbon-bow' } });
    expect((await body(dup)).error.code).toBe('ALREADY_OWNED');
    const lvl = await h.call('POST', '/shop/buy', { token, body: { itemId: 'gold-crown' } });
    expect((await body(lvl)).error.code).toBe('LEVEL_TOO_LOW');
  });
});

describe('Kibo NFT', () => {
  it('hatch without an authority returns 503 AUTHORITY_NOT_READY', async () => {
    const { token } = await login(h);
    const r = await h.call('POST', '/kibo/hatch', { token, body: { name: 'Bao' } });
    expect(r.status).toBe(503);
    expect((await body(r)).error.code).toBe('AUTHORITY_NOT_READY');
  });

  it('hatch with an unfunded authority returns 503 AUTHORITY_NOT_READY', async () => {
    const h2 = await createHarness({
      // throwaway devnet test key (never funded)
      KIBO_AUTHORITY_SECRET: (() => {
        const w = newWallet();
        return JSON.stringify([...w.secret, ...w.pub]);
      })(),
    });
    try {
      h2.stub((url, init) => {
        if (url === h2.env.RPC_DEVNET && JSON.parse(String(init!.body)).method === 'getBalance')
          return json({ jsonrpc: '2.0', id: JSON.parse(String(init!.body)).id, result: { context: { slot: 1 }, value: 0 } });
      });
      const { token } = await login(h2);
      const r = await h2.call('POST', '/kibo/hatch', { token, body: {} });
      expect(r.status).toBe(503);
      const e = (await body(r)).error;
      expect(e.code).toBe('AUTHORITY_NOT_READY');
      expect(e.message).toMatch(/fund it/);
    } finally {
      await h2.dispose();
    }
  });

  it('level-up needs enough XP; works off-chain before hatching', async () => {
    const { token, wallet } = await login(h);
    const no = await h.call('POST', '/kibo/level-up', { token });
    expect(no.status).toBe(409);
    expect((await body(no)).error.code).toBe('NOT_ENOUGH_XP');
    await h.env.DB.prepare('UPDATE pets SET xp = ? WHERE wallet = ?').bind(xpForLevel(1) + 7, wallet.address).run();
    const ok = await h.call('POST', '/kibo/level-up', { token });
    expect(ok.status).toBe(200);
    expect(await body(ok)).toMatchObject({ level: 2, signature: null, onchain: false, form: 'baby', rebateTier: 0 });
    expect((await body(await h.call('GET', '/me', { token }))).pet).toMatchObject({ level: 2, xp: 7, xpForNext: 283 });
  });

  it('level 10 picks a form (default Flow when the portfolio is unknown)', async () => {
    const { token, wallet } = await login(h);
    await h.env.DB.prepare('UPDATE pets SET level = 9, xp = ? WHERE wallet = ?').bind(xpForLevel(9), wallet.address).run();
    const ok = await body(await h.call('POST', '/kibo/level-up', { token }));
    expect(ok).toMatchObject({ level: 10, form: 'Flow', evolved: true, rebateTier: 50 });
  });

  it('rename validates and updates; /meta 404s for unknown assets', async () => {
    const { token } = await login(h);
    expect((await h.call('POST', '/kibo/rename', { token, body: { name: '' } })).status).toBe(400);
    expect(await body(await h.call('POST', '/kibo/rename', { token, body: { name: 'Bao' } }))).toMatchObject({ name: 'Bao', onchain: false });
    expect((await h.call('GET', `/meta/${MINT}`)).status).toBe(404);
  });

  it('/meta serves NFT JSON for a hatched pet', async () => {
    const { wallet } = await login(h);
    await h.env.DB.prepare('UPDATE pets SET asset = ?, name = ? WHERE wallet = ?').bind(MINT2, 'Mochi', wallet.address).run();
    const m = await body(await h.call('GET', `/meta/${MINT2}`));
    expect(m.name).toBe('Kibo · Mochi');
    expect(m.image).toMatch(/\/img\/kibo\.png$/);
    expect(m.attributes).toEqual([
      { trait_type: 'level', value: '1' },
      { trait_type: 'xp', value: '0' },
      { trait_type: 'form', value: 'baby' },
      { trait_type: 'mood', value: 'happy' },
    ]);
  });
});

describe('CoinGecko proxy', () => {
  it('builds allow-listed upstream URLs, caches 60s, passes upstream errors', async () => {
    const { token } = await login(h);
    let hits = 0;
    h.stub((url, init) => {
      if (url.startsWith('https://api.coingecko.com/api/v3/coins/markets')) {
        hits++;
        expect((init!.headers as any)['x-cg-pro-api-key']).toBeUndefined();
        return json([{ id: 'solana', current_price: 200 }]);
      }
      if (url.includes('/top_holders')) return json({ status: { error_message: 'Pro only' } }, 401);
    });
    const r1 = await h.call('GET', '/cg/markets?ids=solana,bitcoin', { token });
    expect(r1.status).toBe(200);
    expect(r1.headers.get('x-cache')).toBe('MISS');
    const r2 = await h.call('GET', '/cg/markets?ids=solana,bitcoin', { token });
    expect(r2.headers.get('x-cache')).toBe('HIT');
    expect(hits).toBe(1);
    const err = await h.call('GET', `/cg/top-holders/solana/${MINT}`, { token });
    expect(err.status).toBe(401);
    expect((await body(err)).error.code).toBe('UPSTREAM_ERROR');
    // Allow-list: path traversal / bad params never reach upstream.
    expect((await h.call('GET', '/cg/markets?ids=../../admin', { token })).status).toBe(400);
    expect((await h.call('GET', '/cg/ohlcv/solana/xx?timeframe=year', { token })).status).toBe(400);
    expect((await h.call('GET', '/cg/whatever', { token })).status).toBe(404);
  });

  it('maps endpoints to the documented upstream paths', async () => {
    const { token } = await login(h);
    h.stub(() => json({ data: [] }));
    const before = h.calls.length;
    await h.call('GET', `/cg/token-prices?network=solana&addresses=${MINT},${MINT2}`, { token });
    await h.call('GET', `/cg/token-info/solana/${MINT}`, { token });
    await h.call('GET', `/cg/token/solana/${MINT}`, { token });
    await h.call('GET', `/cg/ohlcv/solana/${POOL}?timeframe=hour&aggregate=1&limit=100`, { token });
    await h.call('GET', '/cg/trending?network=solana', { token });
    await h.call('GET', '/cg/new-pools?network=solana', { token });
    const urls = h.calls.slice(before).map((u) => u.replace('https://api.coingecko.com/api/v3', ''));
    expect(urls).toEqual([
      `/onchain/simple/networks/solana/token_price/${MINT},${MINT2}?include_24hr_price_change=true`,
      `/onchain/networks/solana/tokens/${MINT}/info`,
      `/onchain/networks/solana/tokens/${MINT}?include=top_pools`,
      `/onchain/networks/solana/pools/${POOL}/ohlcv/hour?aggregate=1&currency=usd&limit=100`,
      '/onchain/networks/solana/trending_pools?include=base_token&page=1',
      '/onchain/networks/solana/new_pools?include=base_token&page=1',
    ]);
  });

  it('uses the pro base URL + header when CG_PLAN=pro', async () => {
    const h2 = await createHarness({ CG_PLAN: 'pro', CG_API_KEY: 'k' });
    try {
      let seen: any;
      h2.stub((url, init) => {
        seen = { url, headers: init!.headers };
        return json([]);
      });
      const { token } = await login(h2);
      await h2.call('GET', '/cg/markets?ids=solana', { token });
      expect(seen.url.startsWith('https://pro-api.coingecko.com/api/v3/coins/markets')).toBe(true);
      expect(seen.headers['x-cg-pro-api-key']).toBe('k');
    } finally {
      await h2.dispose();
    }
  });
});

describe('swap, lists, rate limit', () => {
  it('swap is mainnet only', async () => {
    const { token } = await login(h);
    const r = await h.call('POST', '/swap/order', { token, body: { inputMint: MINT, outputMint: MINT2, amount: '1000' } });
    expect(r.status).toBe(409);
    expect((await body(r)).error.code).toBe('SWAP_MAINNET_ONLY');
  });

  it('swap order on mainnet proxies Jupiter with referral and records a row', async () => {
    const h2 = await createHarness({ CLUSTER: 'mainnet', JUP_API_KEY: 'jk', JUP_REFERRAL_ACCOUNT: MINT2 });
    try {
      let seen: any;
      h2.stub((url, init) => {
        if (url.startsWith('https://api.jup.ag/swap/v2/order')) {
          seen = { url: new URL(url), headers: init!.headers };
          return json({ requestId: 'req-1', inAmount: '1000', outAmount: '990', feeBps: 50, feeMint: MINT, transaction: 'AAAA' });
        }
      });
      const { token, wallet } = await login(h2);
      const r = await h2.call('POST', '/swap/order', { token, body: { inputMint: MINT, outputMint: MINT2, amount: '1000' } });
      expect(r.status).toBe(200);
      expect(seen.url.searchParams.get('taker')).toBe(wallet.address);
      expect(seen.url.searchParams.get('referralFee')).toBe('50');
      expect(seen.url.searchParams.get('referralAccount')).toBe(MINT2);
      expect(seen.headers['x-api-key']).toBe('jk');
      const row = await h2.env.DB.prepare('SELECT * FROM swaps WHERE request_id = ?').bind('req-1').first<any>();
      expect(row).toMatchObject({ wallet: wallet.address, status: 'ordered', fee_bps: 50 });
    } finally {
      await h2.dispose();
    }
  });

  it('watchlist CRUD', async () => {
    const { token } = await login(h);
    expect((await h.call('POST', '/watchlist', { token, body: { item: MINT } })).status).toBe(201);
    expect((await h.call('POST', '/watchlist', { token, body: { item: 'solana' } })).status).toBe(201);
    expect((await body(await h.call('GET', '/watchlist', { token }))).items).toHaveLength(2);
    expect((await h.call('DELETE', `/watchlist?item=${MINT}`, { token })).status).toBe(200);
    expect((await h.call('DELETE', `/watchlist?item=${MINT}`, { token })).status).toBe(404);
    expect((await h.call('POST', '/watchlist', { token, body: { item: 'DROP TABLE' } })).status).toBe(400);
  });

  it('address book CRUD with address validation', async () => {
    const { token } = await login(h);
    expect((await h.call('POST', '/address-book', { token, body: { label: 'Mom', address: 'nope' } })).status).toBe(400);
    const c = await h.call('POST', '/address-book', { token, body: { label: 'Mom', address: MINT2 } });
    expect(c.status).toBe(201);
    const { id } = await body(c);
    expect((await h.call('POST', '/address-book', { token, body: { label: 'Again', address: MINT2 } })).status).toBe(409);
    const p = await h.call('PATCH', `/address-book/${id}`, { token, body: { label: 'Mum' } });
    expect((await body(p)).label).toBe('Mum');
    expect((await body(await h.call('GET', '/address-book', { token }))).entries).toHaveLength(1);
    expect((await h.call('DELETE', `/address-book/${id}`, { token })).status).toBe(200);
    // Another wallet cannot touch my entries.
    const other = await login(h);
    const c2 = await body(await h.call('POST', '/address-book', { token, body: { label: 'X', address: MINT } }));
    expect((await h.call('DELETE', `/address-book/${c2.id}`, { token: other.token })).status).toBe(404);
  });

  it('alerts + push registration', async () => {
    const { token } = await login(h);
    const a = await h.call('POST', '/alerts', { token, body: { kind: 'price_above', address: MINT, threshold: 1.5 } });
    expect(a.status).toBe(201);
    const { id } = await body(a);
    expect((await body(await h.call('GET', '/alerts', { token }))).alerts).toHaveLength(1);
    expect((await h.call('DELETE', `/alerts/${id}`, { token })).status).toBe(200);
    expect((await h.call('POST', '/push/register', { token, body: { token: 'ExponentPushToken[abc123xyz]' } })).status).toBe(200);
    expect((await h.call('POST', '/push/register', { token, body: { token: '<script>' } })).status).toBe(400);
  });

  it('rate limit returns 429 after the per-minute budget', async () => {
    const { token } = await login(h);
    // Limit is 10/min for /kibo; allow for a minute boundary falling inside the loop.
    let first429 = -1;
    for (let i = 0; i < 22 && first429 < 0; i++) {
      if ((await h.call('POST', '/kibo/rename', { token, body: { name: `N${i}` } })).status === 429) first429 = i;
    }
    expect(first429).toBeGreaterThanOrEqual(10);
    const r = await h.call('POST', '/kibo/rename', { token, body: { name: 'Z' } });
    expect((await body(r)).error.code).toBe('RATE_LIMITED');
  });
});

describe('outfits', () => {
  it('equip needs ownership and the right slot; /me reports the outfit', async () => {
    const { token, wallet } = await login(h);
    const notOwned = await h.call('POST', '/shop/equip', { token, body: { slot: 'neck', itemId: 'knit-scarf' } });
    expect((await body(notOwned)).error.code).toBe('NOT_OWNED');
    await h.env.DB.prepare("INSERT INTO bites_ledger (wallet, delta, reason, ref, created_at) VALUES (?, 500, 'test', 'grant2', 0)").bind(wallet.address).run();
    expect(await body(await h.call('POST', '/shop/buy', { token, body: { itemId: 'knit-scarf' } }))).toMatchObject({ bought: true });
    const wrong = await h.call('POST', '/shop/equip', { token, body: { slot: 'head', itemId: 'knit-scarf' } });
    expect((await body(wrong)).error.code).toBe('WRONG_SLOT');
    expect(await body(await h.call('POST', '/shop/equip', { token, body: { slot: 'neck', itemId: 'knit-scarf' } }))).toEqual({ equipped: { neck: 'knit-scarf' } });
    expect((await body(await h.call('GET', '/me', { token }))).outfit).toEqual({ neck: 'knit-scarf' });
    expect(await body(await h.call('POST', '/shop/equip', { token, body: { slot: 'neck', itemId: null } }))).toEqual({ equipped: {} });
  });

  it('KIBO items need a verified payment', async () => {
    const { token } = await login(h);
    const r = await h.call('POST', '/shop/buy', { token, body: { itemId: 'golden-halo' } });
    expect(['KIBO_NOT_READY', 'PAYMENT_REQUIRED']).toContain((await body(r)).error.code);
  });
});

describe('gacha', () => {
  it('lists packs, opens a Bites pack, enforces cost and blocks buying gacha items', async () => {
    const { token, wallet } = await login(h);
    const g = await body(await h.call('GET', '/gacha', { token }));
    expect(g.packs.map((p: any) => p.id)).toEqual(['pouch', 'chest', 'vault']);
    const poor = await h.call('POST', '/gacha/open', { token, body: { packId: 'pouch' } });
    expect((await body(poor)).error.code).toBe('NOT_ENOUGH_BITES');
    await h.env.DB.prepare("INSERT INTO bites_ledger (wallet, delta, reason, ref, created_at) VALUES (?, 1000, 'test', 'grant-g', 0)").bind(wallet.address).run();
    const r = await body(await h.call('POST', '/gacha/open', { token, body: { packId: 'pouch' } }));
    expect(['common', 'rare', 'epic', 'legendary']).toContain(r.tier);
    expect(['bites', 'kibo', 'outfit']).toContain(r.prize.type);
    expect(r.pack.today).toBe(1);
    const after = await body(await h.call('GET', '/gacha', { token }));
    expect(after.recent).toHaveLength(1);
    const kibo = await h.call('POST', '/gacha/open', { token, body: { packId: 'chest' } });
    expect(['KIBO_NOT_READY', 'PAYMENT_REQUIRED']).toContain((await body(kibo)).error.code);
    const buy = await h.call('POST', '/shop/buy', { token, body: { itemId: 'galaxy-crown' } });
    expect((await body(buy)).error.code).toBe('GACHA_ONLY');
  });
});
