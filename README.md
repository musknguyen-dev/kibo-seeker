# Kibo · the plush pet that looks after your wallet

**Kibo is a native Android Solana wallet companion for Seeker.** A fluffy 3D pet lives on your home screen: its mood follows your portfolio, it reads the market for you with CoinGecko data, warns you before you buy a risky token, lets you pay by tapping phones over NFC, pings you when a price hits your target, and grows (and dresses up) as you use your wallet well.

Built for the **Long Tail: Seeker Mobile Apps with CoinGecko Data** track (Solana Mobile × CoinGecko × Superteam, December 2026). Everything in this repo was built during the hackathon, starting 5 Dec 2026.

| | |
|---|---|
| **APK** | [Download the latest release](../../releases/latest) (arm64-v8a + x86_64, works on Seeker, any Android phone, and the emulator) |
| **Demo video (≤3 min)** | _link added at submission_ |
| **Network** | Solana **devnet** (swaps via Jupiter are mainnet-only by design) |
| **API** | `https://kibo-api.pageforyou.workers.dev` (Cloudflare Worker; holds the CoinGecko key, never the app) |

<p>
  <img src="docs/screenshots/home.png" width="200" alt="Home: Kibo, portfolio chart, send / receive / swap" />
  <img src="docs/screenshots/market-brief.png" width="200" alt="Kibo's market brief from CoinGecko data" />
  <img src="docs/screenshots/nfc-tap-to-pay.png" width="200" alt="Tap to pay over NFC" />
  <img src="docs/screenshots/kibo-assistant.png" width="200" alt="Kibo's home: assistant features" />
</p>

## Why it only makes sense on a phone

- **Tap to pay / tap to receive over NFC.** The receiving phone becomes an NFC tag carrying a Solana Pay request (Host Card Emulation); the payer taps, reviews and signs with their wallet. You can also write the request to an NFC sticker.
- **Camera scan before you buy.** Scan a token or Solana Pay QR (or pick a photo) and Kibo explains the token's risk in plain language before any buy.
- **Price alerts that actually arrive.** Set a target on any token; Kibo checks every minute in the foreground and about every 15 minutes in the background (WorkManager), and fires a system notification that opens the token with Swap one tap away.
- **Home-screen widget** with your wallet value, 24h change and Kibo's level.
- **Biometric lock, haptics, a 3D pet you can pat** (tap, tickle, hold to pet), all native.

## How CoinGecko API is used

CoinGecko data is the core of the app. All calls go through our Worker (`worker/src/routes/cg.ts`), which holds the key; nothing is bundled in the APK. Data is attributed right below where it is shown ("Price data by CoinGecko", "On-chain data provided by GeckoTerminal"), linked to the source.

| Feature | Endpoint(s) | Where |
|---|---|---|
| Wallet value, 24h change, Kibo's mood | `/coins/markets` (prices, logos, 24h change) | Home, token list |
| Portfolio line chart (24H / 7D) | `/coins/markets?sparkline=true` (7-day hourly prices × your balances) | Home |
| Kibo's **market brief**: mood of the market, top mover, biggest drop, 7-day leader, volatility, in plain sentences | `/coins/markets` | Kibo → Market brief |
| **Wallet check-up**: health score, concentration, stablecoin share, tips | `/coins/markets` | Kibo → Wallet check-up |
| **Trending** and **new pools** on Solana | `/onchain/networks/solana/trending_pools`, `/new_pools` | Explore, Market brief |
| **Scan**: GT score, mint / freeze authority, honeypot, holder concentration → risk flags | `/onchain/networks/solana/tokens/{address}?include=top_pools`, `/tokens/{address}/info` | Scan |
| **Price alerts** | `/coins/markets` (foreground + background checks) | Alerts |
| **Candle Guess** game, resolved by the server after one hour | `/onchain/networks/solana/pools/{pool}/ohlcv/minute` | Kibo → Candle guess |

## How Solana Mobile is used

- **Built from the official template** (`npx solana-mobile@latest create`, `expo-kit-minimal`), Expo / React Native, `@solana/kit` throughout.
- **Seeker Connect / Mobile Wallet Adapter** for connect, **Sign In With Solana** (server-verified nonce, domain and signature), and signing (`signAndSendTransactions`, `signTransactions`). Kibo never sees private keys.
- **Real transactions on devnet**: SOL and SPL transfers (every transaction is simulated before the wallet is asked), Solana Pay links, NFC payments, and in-app purchases paid in **devnet $KIBO (SPL) or SOL** that the Worker verifies on-chain (token-balance deltas / system transfers, one signature = one purchase).
- **Kibo pet NFT** (Metaplex Core, devnet) minted to your wallet when the egg hatches; level-ups update its on-chain attributes.
- **Seeker Genesis Token** check at sign-in unlocks Seeker perks; **SKR** is recognised in the wallet.

## Features in one minute

- **Wallet**: balances, send (address-poisoning checks), receive (QR + Solana Pay request), history, swap (Jupiter, mainnet) and cross-chain bridge.
- **Kibo**: a 3D plush pet (custom fur shader) whose mood follows your portfolio. XP comes from useful habits (scanning tokens, check-ins, guessing candles), not trading volume. Hatch it into an NFT and level it up.
- **Kibo's home** (centre tab): the assistant: market brief, wallet check-up, 7-day digest, token scan, price alerts.
- **Wardrobe**: 24 procedurally modelled 3D accessories in four slots (head, face, neck, back), bought with in-game Bites or devnet KIBO.
- **Gacha**: three chrome-foil blind packs (Bites / KIBO / SOL on devnet) that you tear open in 3D; the card inside rises, flips and lands in a staged reveal with haptics. Published odds, a pity counter and daily limits, all rolled on the server; exclusive outfits, Bites or KIBO.
- **Notifications inbox**, **6 languages** (EN, VI, ES, ZH, JA, KO), **light / dark theme**, app lock with biometrics + passcode.

## Run it

Requirements: Node 20+, Android SDK / an emulator or a device, a wallet that speaks MWA (Seed Vault on Seeker, Phantom, Solflare, or the [Fake Wallet](https://github.com/solana-mobile/mobile-wallet-adapter/tree/main/android/fakewallet) on an emulator).

1. **API (optional, a deployed one is the default for release builds)**
   ```bash
   cd worker && npm install
   cp .dev.vars.example .dev.vars   # fill in your own keys (CoinGecko key, devnet authority, JWT secret)
   npm run db:migrate:local && npm run dev
   ```
   Deployed, `RPC_DEVNET` / `RPC_MAINNET` are Worker secrets pointing at a keyed RPC (Helius): public Solana RPCs refuse Cloudflare Workers. To try KIBO / SOL purchases with a test wallet: `node scripts/fund-test-wallet.mjs <address> 0.2 200` (devnet SOL + test KIBO).
2. **App**
   ```bash
   cd app && npm install
   cp .env.example .env              # EXPO_PUBLIC_API_URL; defaults to the Worker on your machine (10.0.2.2:8787)
   npm run android                   # dev build (Expo Go can't load MWA / NFC native modules)
   ```
   Release builds use `app/.env.production` (the deployed API).
3. Open Kibo, tap **I have a wallet**, approve the connection and the free sign-in message in your wallet, create a passcode, hatch your egg.

Tests: `cd app && npm test` (unit), `cd worker && npm test` (routes against Miniflare D1/KV), `node app/e2e/walkthrough.cjs` (end-to-end on the web preview).

## Repo layout

| Folder | What |
|---|---|
| `app/` | Expo / React Native app (Android). `components/kibo` = the 3D pet and wardrobe, `components/gacha` = packs, `lib/` = wallet, alerts, insights, i18n |
| `worker/` | Cloudflare Worker (Hono + D1 + KV + Cron): SIWS auth, CoinGecko proxy, Kibo NFT, XP / quests, shop, gacha, payment verification |
| `design/` | UI prototype and the Kibo 3D source baked into the app |
| `docs/` | Screenshots |

## Security model (short)

Non-custodial. Every transaction is simulated before signing; if a wallet reports a send as failed, Kibo never resends: it looks the transaction up on chain by its blockhash first, so a payment that did land still completes the purchase; recipients are checked for invalid, self, first-time, program-owned and look-alike addresses; purchases are verified on-chain by the server and each payment signature can be used once; secrets (CoinGecko key, devnet authority, JWT secret) live only in Worker secrets; no key ships in the APK or this repo.

## Notes

- Devnet beta: KIBO and SOL used for in-app purchases are test tokens. Gacha odds are fixed, shown in the app and rolled server-side.
- CoinGecko data is used under CoinGecko's attribution guide; Kibo is not affiliated with or endorsed by CoinGecko.

MIT licensed (see `app/LICENSE`).
