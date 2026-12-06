// Route-test harness: real D1 + KV from Miniflare (via wrangler getPlatformProxy, in-memory),
// the Hono app running in Node, and a stub for all outbound HTTP (CoinGecko, RPC, Jupiter).
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getPlatformProxy, unstable_splitSqlQuery } from 'wrangler';
import { ed25519 } from '@noble/curves/ed25519';
import bs58 from 'bs58';
import { createSignInMessage } from '@solana/wallet-standard-util';
import { createApp } from '../src/index';
import type { Env } from '../src/env';
import { http } from '../src/lib/http';
import { bytesToB64 } from '../src/lib/siws';

export type FetchStub = (url: string, init?: RequestInit) => Response | Promise<Response> | undefined;

export interface Harness {
  env: Env;
  app: ReturnType<typeof createApp>;
  call: (method: string, path: string, opts?: { body?: unknown; token?: string; headers?: Record<string, string> }) => Promise<Response>;
  stub: (fn: FetchStub | null) => void;
  calls: string[];
  dispose: () => Promise<void>;
}

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

export async function createHarness(overrides: Partial<Env> = {}): Promise<Harness> {
  const proxy = await getPlatformProxy<Env>({ configPath: join(ROOT, 'wrangler.jsonc'), persist: false, envFiles: [] });
  const env: Env = {
    ...(proxy.env as Env),
    JWT_SECRET: 'test-secret-test-secret-test-secret',
    KIBO_AUTHORITY_SECRET: undefined,
    CG_API_KEY: undefined,
    // Pin test defaults so a developer's local .dev.vars (keys, RPC relay) never changes test results.
    CG_PLAN: 'public',
    CLUSTER: 'devnet',
    RPC_DEVNET: 'https://api.devnet.solana.com',
    RPC_MAINNET: 'https://api.mainnet-beta.solana.com',
    JUP_API_KEY: undefined,
    JUP_REFERRAL_ACCOUNT: undefined,
    KIBO_TOKEN_MINT: undefined,
    ...overrides,
  };
  const sql = readdirSync(join(ROOT, 'migrations')).filter((f) => f.endsWith('.sql')).sort().map((f) => readFileSync(join(ROOT, 'migrations', f), 'utf8')).join(String.fromCharCode(10));
  const stmts = unstable_splitSqlQuery(sql).filter((s) => s.trim().length);
  await env.DB.batch(stmts.map((s) => env.DB.prepare(s)));

  const app = createApp();
  let stubFn: FetchStub | null = null;
  const calls: string[] = [];
  const realFetch = http.fetch;
  http.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    calls.push(url);
    const r = stubFn ? await stubFn(url, init) : undefined;
    if (r) return r;
    return new Response(JSON.stringify({ error: 'no stub for ' + url }), { status: 599 });
  };

  let ipCounter = 0;
  const call: Harness['call'] = async (method, path, opts = {}) => {
    const headers: Record<string, string> = { 'cf-connecting-ip': `10.0.0.${++ipCounter % 250}`, ...(opts.headers ?? {}) };
    if (opts.token) headers.authorization = `Bearer ${opts.token}`;
    let body: string | undefined;
    if (opts.body !== undefined) {
      headers['content-type'] = 'application/json';
      body = JSON.stringify(opts.body);
    }
    return app.request(path, { method, headers, body }, env);
  };

  return {
    env,
    app,
    call,
    stub: (fn) => {
      stubFn = fn;
    },
    calls,
    dispose: async () => {
      http.fetch = realFetch;
      await proxy.dispose();
    },
  };
}

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });

export function newWallet() {
  const secret = ed25519.utils.randomPrivateKey();
  const pub = ed25519.getPublicKey(secret);
  return { secret, pub, address: bs58.encode(pub) };
}

/** Signs a SIWS input exactly like a wallet would (same formatter verifySignIn uses). */
export function signIn(w: ReturnType<typeof newWallet>, input: any) {
  const message = createSignInMessage({ ...input, address: input.address ?? w.address });
  const signature = ed25519.sign(message, w.secret);
  return {
    input,
    output: {
      account: { address: w.address, publicKey: bytesToB64(w.pub) },
      signedMessage: bytesToB64(message),
      signature: bytesToB64(signature),
    },
  };
}

/** Full happy-path login; returns the JWT. */
export async function login(h: Harness, w = newWallet()) {
  const n = await h.call('POST', '/auth/nonce', { body: { address: w.address } });
  const input = await n.json();
  const v = await h.call('POST', '/auth/verify', { body: signIn(w, input) });
  if (v.status !== 200) throw new Error(`login failed ${v.status} ${await v.text()}`);
  const { token } = (await v.json()) as { token: string };
  return { token, wallet: w };
}
