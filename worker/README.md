# kibo-api (Cloudflare Worker)

Backend for **Kibo**, a non-custodial Solana wallet and plush-pet game. Built with Hono, D1, KV, a 5-minute cron, SIWS sessions, a CoinGecko proxy, a Jupiter proxy (mainnet only), and Metaplex Core pet NFTs on **devnet**.

The server **never handles user private keys**. Its only key is a DEVNET "Kibo authority" keypair. That key pays fees and is the update authority for pet NFTs. The user's wallet owns the NFT.

## Setup (local only)

```bash
cd worker
npm install
npm run keygen              # writes .dev.vars (gitignored): JWT_SECRET + a DEVNET authority keypair, prints its public key
npm run db:migrate:local    # wrangler d1 migrations apply kibo --local
npm run dev                 # wrangler dev --local  -> http://127.0.0.1:8787
node scripts/smoke.mjs      # optional: signs in with a throwaway key and hits a few routes
npm run typecheck && npm test
```

To mint pets, fund the authority printed by `keygen` on devnet. Use https://faucet.solana.com or `solana airdrop 1 <PUBKEY> --url devnet`. Without funds, `/kibo/hatch` returns `503 AUTHORITY_NOT_READY`.

> **Important: public Solana RPC does not work from Workers.** `api.devnet.solana.com` and `api.mainnet-beta.solana.com` answer `403 "Your IP or provider is blocked"` to any request that carries the `CF-Worker` header. Workers add that header to every subrequest, including under `wrangler dev`. Set `RPC_DEVNET` (and `RPC_MAINNET`) to a provider URL such as Helius, Triton, QuickNode or Alchemy. You can do this in `.dev.vars` (vars there override `wrangler.jsonc`) or as a secret. Until then, the RPC-backed features return a clear error that names this fix: hatch, level-up and rename on-chain, `/xp/transfer`, and the SGT check (which fails silently and never blocks login).

> **CoinGecko onchain endpoints need a key.** The keyless public API serves `/coins/markets` but returns 401 for `/onchain/*`. Set `CG_API_KEY` and `CG_PLAN=demo` (or `pro`). The routes affected are risk, token prices, OHLCV, trending, new pools and candle guesses.

## Configuration

| Name | Kind | Default | Notes |
|---|---|---|---|
| `CLUSTER` | var | `devnet` | `devnet` or `mainnet`. Swaps need `mainnet`. Transfer XP reads txs from this cluster. |
| `SIWS_DOMAIN` | var | `kibo.app` | Must match the `domain` the wallet signs. |
| `RPC_DEVNET` | var | `https://api.devnet.solana.com` | Use a provider URL (see note above). |
| `RPC_MAINNET` | var | `https://api.mainnet-beta.solana.com` | SGT check and portfolio mix. Use a provider URL. |
| `CG_PLAN` | var | `public` | `public` (no key, api.coingecko.com), `demo` (`x-cg-demo-api-key`), `pro` (pro-api + `x-cg-pro-api-key`). |
| `JWT_SECRET` | secret | (none) | Required. HS256 session key, at least 16 characters. |
| `KIBO_AUTHORITY_SECRET` | secret | (none) | DEVNET keypair, as base58 or a JSON array of 64 bytes. Without it, NFT routes return 503 `AUTHORITY_NOT_READY`. |
| `CG_API_KEY` | secret | (none) | Optional. Needed for `/onchain/*`. |
| `JUP_API_KEY` | secret | (none) | Optional. Sent as `x-api-key`. |
| `JUP_REFERRAL_ACCOUNT` | secret | (none) | Optional. Adds `referralAccount` + `referralFee=50`. |

For a real deployment (not done yet), first choose a Cloudflare account. Then create the D1 database and KV namespace, replace the placeholder ids in `wrangler.jsonc`, and run `npx wrangler secret put <NAME>` for each secret. There is deliberately no `account_id` in the config.

## API

All routes speak JSON. Errors always use the shape `{"error":{"code","message","details?"}}`. Every route needs `Authorization: Bearer <JWT>` except `/health`, `/auth/*`, `/meta/*` and `/img/*`. Inputs are validated with zod, and failures return `400 VALIDATION_ERROR`. A KV rate limit applies per wallet (or per IP before login), per route group, per minute: auth 20, kibo 10, xp 30, guess 20, swap 30, cg 120, risk 30, meta 120, others 60. Going over returns `429 RATE_LIMITED`.

### Auth (Sign In With Solana)
- `POST /auth/nonce {address}` returns the SIWS input `{domain, address, statement, nonce, issuedAt, expirationTime(+10m), chainId:"solana:devnet"}`. The nonce is stored in KV for 600 s.
- `POST /auth/verify {input, output:{account:{address, publicKey(b64)}, signedMessage(b64), signature(b64)}}` returns `{token, expiresIn, newUser, user, pet}`. It checks the domain, statement and chain, the expiry and issuedAt, and the address match. The nonce must exist for that address and is deleted on use. Finally it runs `verifySignIn`. The SGT lookup is best effort.

### Profile and game
- `GET /me` returns user, pet `{asset, name, level, xp, xpForNext, canLevelUp, form, mood, moodInputs}`, bites, streak and `rebateTier` (0/25/50/75/100). Calling it counts as the daily visit.
- `POST /kibo/hatch {name?}` returns `{asset, signature, explorer}`. It creates a Core asset with the user as owner, the authority as payer and update authority, the name `Kibo · <name>`, `uri=<origin>/meta/<asset>`, and attributes level/xp/form/mood. Limit is one per wallet (`409 ALREADY_HATCHED`). Returns `503 AUTHORITY_NOT_READY` if the key is missing or unfunded, or the RPC is blocked.
- `POST /kibo/level-up` returns `{level, signature, form, evolved, rebateTier, pet}`. It needs `xp >= xpForLevel(level)`. The FULL attribute list is rewritten on-chain, then D1 is updated. The form is locked at level 10 (Blaze, Calm, Flow or Prism) based on the mainnet portfolio mix, with Flow as the default. Before hatching, the level-up happens off-chain only (`signature: null`).
- `POST /kibo/rename {name}` updates D1, plus the on-chain name if the pet is hatched.
- `GET /meta/:asset` returns NFT JSON (name, symbol, description, image=`<origin>/img/kibo.png` placeholder, attributes).
- `POST /xp/checkin`: once per UTC day. Base 20 XP times the streak multiplier (x1.0, +0.1 per day, max x2.0), plus 10 Bites.
- `POST /xp/scan {mint}`: +10 XP, for unique mints, up to 5 per day.
- `POST /xp/skip {mint}`: +25 XP, once per mint. Only allowed if `/risk` said caution or high within the last hour.
- `POST /xp/transfer {signature}`: +20 XP, up to 10 per day, each signature credited once. The tx must be confirmed, have no error, be under 24 h old, and have the user as signed fee payer. It must contain a System transfer of at least 0.001 SOL to someone else, or an SPL `transfer`/`transferChecked` whose authority is the user.
- `GET /quests` returns today's quests (Visit Kibo, Guess a candle, Make a transfer/swap, Scan a token, and the weekly "hold" stub) with progress and claimed status. `POST /quests/:id/claim` pays XP and Bites once per period.
- `POST /guess {network, pool, symbol, direction}`: up to 3 per day. Records the latest minute-candle close. The cron resolves guesses after 1 h and pays +30 XP if correct (ties are void). `GET /guesses` (or `GET /guess`) lists them.
- `GET /bites` returns balance and history. `GET /shop` returns the catalog with owned flags. `POST /shop/buy {itemId}` does an atomic debit. Accessory NFT minting is a TODO.
- Level curve: `xpForLevel(n) = round(100 * n^1.5)` (100, 283, 520, 800, ...). It lives in `src/lib/game.ts`.

### Market data
- `GET /cg/markets?ids=`, `GET /cg/token-prices?network=solana&addresses=a,b`, `GET /cg/token-info/:network/:address`, `GET /cg/token/:network/:address`, `GET /cg/ohlcv/:network/:pool?timeframe=hour&aggregate=1&limit=100`, `GET /cg/trending?network=solana`, `GET /cg/new-pools?network=solana`, `GET /cg/top-holders/:network/:address`. These are allow-listed and built server-side. Responses are cached 60 s in KV (header `x-cache: HIT|MISS`). Upstream status codes are passed through.
- `GET /risk/:address` returns `{level: safe|caution|high, score, flags:[{key, ok, title, detail}], token, source}`. Scoring is a pure function in `src/lib/risk.ts`.

### Swap (mainnet only)
- `POST /swap/order {inputMint, outputMint, amount, slippageBps?}` proxies Jupiter `GET /swap/v2/order`, with `taker` set to the wallet and the referral account if one is set. It records a row in `swaps`.
- `POST /swap/execute {signedTransaction, requestId}` proxies `POST /swap/v2/execute`.
- With `CLUSTER=devnet`, both return `409 SWAP_MAINNET_ONLY`.
- The rebate math is in `src/lib/rebate.ts`. Jupiter keeps 20% of the 0.5% referral fee, and the rebate is computed on the fee actually received.

### Lists
- `GET/POST/DELETE /watchlist` (`DELETE ?item=&network=`)
- `GET/POST /address-book`, `PATCH/DELETE /address-book/:id` (label + address, validated with `isAddress`)
- `GET/POST/DELETE /alerts` (stored only; push delivery is a TODO)
- `POST /push/register {token, platform}`

## Layout

```
src/index.ts            app wiring + scheduled() (cron: resolve guesses)
src/routes/*.ts         auth, me, cg, risk, kibo, meta, xp, quests, guess, shop, swap, lists
src/lib/game.ts         level curve, rebate tiers, streaks, forms, mood, attributes (pure)
src/lib/risk.ts         risk scoring + CoinGecko extraction (pure)
src/lib/rebate.ts       referral fee / rebate math (pure, bigint)
src/lib/solana.ts       kit RPC, SGT check, transfer verification (pure), portfolio mix
src/lib/kibo-nft.ts     Metaplex Core mint / updatePlugin / rename via Umi
migrations/0001_init.sql
scripts/keygen.mjs, scripts/smoke.mjs
test/                   vitest: pure units + route tests on Miniflare D1/KV (getPlatformProxy)
```

## Tests

`npm test` runs pure unit tests plus route tests. The route tests use real D1/KV from Miniflare through `wrangler`'s `getPlatformProxy` (in memory). All outbound HTTP is stubbed through `src/lib/http.ts`, so tests never touch the network.
