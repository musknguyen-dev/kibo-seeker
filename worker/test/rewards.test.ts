import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { mintToData } from '../src/lib/spl'
import { REWARDS, rollBox } from '../src/routes/rewards'
import { createHarness, login, type Harness } from './helpers'

describe('reward helpers', () => {
  it('encodes SPL MintTo (tag 7 + u64 LE)', () => {
    const d = mintToData(1_000_000n)
    expect(d[0]).toBe(7)
    expect(new DataView(d.buffer).getBigUint64(1, true)).toBe(1_000_000n)
  })
  it('lucky box rolls stay inside the ranges', () => {
    expect(rollBox(0.01, 0.5)).toEqual({ type: 'xp', amount: 500 })
    for (let i = 0; i < 200; i++) {
      const r = rollBox(Math.random(), Math.random())
      const max = { xp: 500, bites: 400, kibo: 500 }[r.type]
      expect(r.amount).toBeGreaterThan(0)
      expect(r.amount).toBeLessThanOrEqual(max)
    }
  })
  it('catalog ids are unique and drops are free', () => {
    expect(new Set(REWARDS.map((r) => r.id)).size).toBe(REWARDS.length)
    for (const r of REWARDS.filter((x) => x.section === 'drop')) expect(r.cost).toBe(0)
  })
})

describe('rewards routes', () => {
  let h: Harness
  beforeAll(async () => {
    h = await createHarness()
  })
  afterAll(async () => {
    await h.dispose()
  })
  const give = (wallet: string, n: number) =>
    h.env.DB.prepare(`INSERT INTO bites_ledger (wallet, delta, reason, ref, created_at) VALUES (?, ?, 'test', ?, ?)`).bind(wallet, n, crypto.randomUUID(), Date.now()).run()

  it('needs a session', async () => {
    expect((await h.call('GET', '/rewards')).status).toBe(401)
  })

  it('lists the catalog with states', async () => {
    const { token } = await login(h)
    const r = await h.call('GET', '/rewards', { token })
    expect(r.status).toBe(200)
    const b: any = await r.json()
    const st = (id: string) => b.items.find((i: any) => i.id === id).state
    expect(st('xp-snack')).toBe('available')
    expect(st('xp-feast')).toBe('locked') // level 2
    expect(st('kibo-100')).toBe('unavailable') // no mint in tests
    expect(st('jup-1')).toBe('launch')
  })

  it('XP pack: debits Bites, credits XP, and enforces the daily limit', async () => {
    const { token, wallet } = await login(h)
    const no = await h.call('POST', '/rewards/redeem', { token, body: { id: 'xp-snack' } })
    expect(no.status).toBe(409) // no Bites yet
    expect(((await no.json()) as any).error.code ?? '').toBeDefined()
    await give(wallet.address, 1000)
    for (let i = 0; i < 3; i++) {
      const r = await h.call('POST', '/rewards/redeem', { token, body: { id: 'xp-snack' } })
      expect(r.status).toBe(200)
      const b: any = await r.json()
      expect(b.result).toEqual({ type: 'xp', amount: 50 })
      expect(b.balance).toBe(1000 - 120 * (i + 1))
    }
    const fourth = await h.call('POST', '/rewards/redeem', { token, body: { id: 'xp-snack' } })
    expect(fourth.status).toBe(409)
    const pet = await h.env.DB.prepare('SELECT xp_total FROM pets WHERE wallet = ?').bind(wallet.address).first<{ xp_total: number }>()
    expect(pet!.xp_total).toBeGreaterThanOrEqual(150)
    const list: any = await (await h.call('GET', '/rewards', { token })).json()
    expect(list.items.find((i: any) => i.id === 'xp-snack').state).toBe('limit')
    expect(list.history.length).toBe(3)
  })

  it('a failed limit/balance check leaves no pending rows behind', async () => {
    const { token, wallet } = await login(h)
    await h.call('POST', '/rewards/redeem', { token, body: { id: 'food-full' } })
    const n = await h.env.DB.prepare('SELECT COUNT(*) AS n FROM reward_redemptions WHERE wallet = ?').bind(wallet.address).first<{ n: number }>()
    expect(n!.n).toBe(0)
  })

  it('locked, mainnet and unknown rewards are refused', async () => {
    const { token, wallet } = await login(h)
    await give(wallet.address, 5000)
    expect((await h.call('POST', '/rewards/redeem', { token, body: { id: 'xp-mega' } })).status).toBe(409)
    expect((await h.call('POST', '/rewards/redeem', { token, body: { id: 'usdc-1' } })).status).toBe(409)
    expect((await h.call('POST', '/rewards/redeem', { token, body: { id: 'nope' } })).status).toBe(404)
    expect((await h.call('POST', '/rewards/redeem', { token, body: { id: 'kibo-100' } })).status).toBe(503) // no KIBO mint configured
  })

  it('lucky box gives XP or Bites when no token is configured', async () => {
    const { token, wallet } = await login(h)
    await give(wallet.address, 300)
    const r = await h.call('POST', '/rewards/redeem', { token, body: { id: 'lucky-box' } })
    expect(r.status).toBe(200)
    const b: any = await r.json()
    expect(['xp', 'bites']).toContain(b.result.type)
  })
})

describe('address kind (QR scanner)', () => {
  let h: Harness
  beforeAll(async () => {
    h = await createHarness()
  })
  afterAll(async () => {
    await h.dispose()
  })
  const json = (d: unknown) => new Response(JSON.stringify(d), { status: 200, headers: { 'content-type': 'application/json' } })
  it('tells token mints from wallets', async () => {
    const { token } = await login(h)
    const MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
    const WALLET = '3yX3Dxws4nxfCEtP6kdhRXn39VdEi58fiKaEz9MrV7Cu'
    h.stub((url, init) => {
      const body = JSON.parse(String(init?.body ?? '{}'))
      if (body.method !== 'getAccountInfo') return undefined
      const addr = body.params[0]
      if (addr === MINT) return json({ result: { value: { data: { parsed: { type: 'mint' } }, executable: false } } })
      return json({ result: { value: { data: ['', 'base64'], executable: false } } })
    })
    const a: any = await (await h.call('GET', `/risk/kind/${MINT}`, { token })).json()
    const b: any = await (await h.call('GET', `/risk/kind/${WALLET}`, { token })).json()
    expect(a.kind).toBe('token')
    expect(b.kind).toBe('wallet')
    h.stub(null)
  })
})
