import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createHarness, login, newWallet, signIn, type Harness } from './helpers';
import { buildSignInInput } from '../src/lib/siws';

let h: Harness;
beforeAll(async () => {
  h = await createHarness();
});
afterAll(async () => {
  await h?.dispose();
});

async function nonceFor(address: string) {
  const r = await h.call('POST', '/auth/nonce', { body: { address } });
  expect(r.status).toBe(200);
  return (await r.json()) as any;
}

describe('SIWS auth', () => {
  it('GET /health is public', async () => {
    const r = await h.call('GET', '/health');
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ ok: true, cluster: 'devnet' });
  });

  it('nonce returns a well-formed sign-in input', async () => {
    const w = newWallet();
    const input = await nonceFor(w.address);
    expect(input).toMatchObject({
      domain: 'kibo.app',
      address: w.address,
      statement: 'Sign in to Kibo. This is free and does not move funds.',
      chainId: 'solana:devnet',
    });
    expect(input.nonce.length).toBeGreaterThanOrEqual(16);
    expect(Date.parse(input.expirationTime) - Date.parse(input.issuedAt)).toBe(600_000);
    expect(await h.env.KV.get(`nonce:${input.nonce}`)).toBe(w.address);
  });

  it('nonce rejects an invalid address', async () => {
    const r = await h.call('POST', '/auth/nonce', { body: { address: 'not-an-address' } });
    expect(r.status).toBe(400);
    expect(((await r.json()) as any).error.code).toBe('VALIDATION_ERROR');
  });

  it('valid sign-in passes and returns a working JWT', async () => {
    const w = newWallet();
    const input = await nonceFor(w.address);
    const r = await h.call('POST', '/auth/verify', { body: signIn(w, input) });
    expect(r.status).toBe(200);
    const body = (await r.json()) as any;
    expect(body.token).toBeTypeOf('string');
    expect(body.user.wallet).toBe(w.address);
    expect(body.user.sgtMint).toBeNull(); // SGT RPC is stubbed to fail -> best effort, login not blocked
    expect(body.newUser).toBe(true);
    const me = await h.call('GET', '/me', { token: body.token });
    expect(me.status).toBe(200);
    expect(((await me.json()) as any).user.wallet).toBe(w.address);
  });

  it('wrong domain fails', async () => {
    const w = newWallet();
    const input = await nonceFor(w.address);
    const bad = { ...input, domain: 'evil.app' };
    const r = await h.call('POST', '/auth/verify', { body: signIn(w, bad) });
    expect(r.status).toBe(401);
    expect(((await r.json()) as any).error.code).toBe('SIWS_BAD_DOMAIN');
  });

  it('reused nonce fails', async () => {
    const w = newWallet();
    const input = await nonceFor(w.address);
    const payload = signIn(w, input);
    expect((await h.call('POST', '/auth/verify', { body: payload })).status).toBe(200);
    const again = await h.call('POST', '/auth/verify', { body: payload });
    expect(again.status).toBe(401);
    expect(((await again.json()) as any).error.code).toBe('SIWS_BAD_NONCE');
  });

  it('expired request fails', async () => {
    const w = newWallet();
    const input = buildSignInInput('kibo.app', w.address, Date.now() - 20 * 60_000);
    await h.env.KV.put(`nonce:${input.nonce}`, w.address, { expirationTtl: 600 });
    const r = await h.call('POST', '/auth/verify', { body: signIn(w, input) });
    expect(r.status).toBe(401);
    expect(((await r.json()) as any).error.code).toBe('SIWS_EXPIRED');
  });

  it('mismatched address fails (input for A, signed by B)', async () => {
    const a = newWallet();
    const b = newWallet();
    const input = await nonceFor(a.address);
    const payload = signIn(b, { ...input }); // message says address A, but account/signature are B
    const r = await h.call('POST', '/auth/verify', { body: payload });
    expect(r.status).toBe(401);
    expect(((await r.json()) as any).error.code).toBe('SIWS_ADDRESS_MISMATCH');
  });

  it('nonce issued for another address fails', async () => {
    const a = newWallet();
    const b = newWallet();
    const inputA = await nonceFor(a.address);
    const r = await h.call('POST', '/auth/verify', { body: signIn(b, { ...inputA, address: b.address }) });
    expect(r.status).toBe(401);
    expect(((await r.json()) as any).error.code).toBe('SIWS_BAD_NONCE');
  });

  it('forged signature fails', async () => {
    const w = newWallet();
    const input = await nonceFor(w.address);
    const payload = signIn(w, input);
    const sig = Buffer.from(payload.output.signature, 'base64');
    sig[0] ^= 0xff;
    payload.output.signature = sig.toString('base64');
    const r = await h.call('POST', '/auth/verify', { body: payload });
    expect(r.status).toBe(401);
    expect(((await r.json()) as any).error.code).toBe('SIWS_BAD_SIGNATURE');
  });

  it('protected routes need a valid bearer token', async () => {
    expect((await h.call('GET', '/me')).status).toBe(401);
    const r = await h.call('GET', '/me', { token: 'garbage' });
    expect(r.status).toBe(401);
    expect(((await r.json()) as any).error).toEqual({ code: 'UNAUTHORIZED', message: 'Invalid or expired session' });
  });

  it('unknown routes return the error shape', async () => {
    const { token } = await login(h);
    const r = await h.call('GET', '/nope', { token });
    expect(r.status).toBe(404);
    expect(((await r.json()) as any).error.code).toBe('NOT_FOUND');
  });
});
