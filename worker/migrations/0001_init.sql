-- Kibo API: initial schema (D1 / SQLite).
-- All timestamps are unix milliseconds. `day` columns are UTC dates 'YYYY-MM-DD'.

CREATE TABLE IF NOT EXISTS users (
  wallet            TEXT PRIMARY KEY,           -- base58 address (SIWS subject)
  sgt_mint          TEXT,                        -- Seeker Genesis Token mint (mainnet), if any
  streak            INTEGER NOT NULL DEFAULT 0,  -- consecutive daily check-ins
  last_checkin_day  TEXT,
  last_seen_at      INTEGER,
  last_seen_day     TEXT,
  created_at        INTEGER NOT NULL,
  updated_at        INTEGER NOT NULL
);
-- Perks are keyed by SGT mint (not wallet) so one SGT cannot claim twice; enforced when perks are granted.
CREATE INDEX IF NOT EXISTS users_sgt_mint ON users(sgt_mint);

-- One row per wallet, created at first sign-in. `asset` is NULL until hatched on-chain.
CREATE TABLE IF NOT EXISTS pets (
  wallet          TEXT PRIMARY KEY REFERENCES users(wallet),
  asset           TEXT UNIQUE,                   -- Metaplex Core asset address (devnet)
  name            TEXT NOT NULL DEFAULT 'Mochi',
  level           INTEGER NOT NULL DEFAULT 1,
  xp              INTEGER NOT NULL DEFAULT 0,    -- progress inside the current level
  xp_total        INTEGER NOT NULL DEFAULT 0,    -- lifetime XP
  form            TEXT NOT NULL DEFAULT 'baby',  -- baby | Blaze | Calm | Flow | Prism
  mood            TEXT NOT NULL DEFAULT 'happy',
  fed_at          INTEGER,
  mint_signature  TEXT,
  last_onchain_sig TEXT,
  created_at      INTEGER NOT NULL,
  updated_at      INTEGER NOT NULL
);

-- XP ledger. UNIQUE(source, ref) is the anti-double-credit guard.
CREATE TABLE IF NOT EXISTS xp_events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  wallet      TEXT NOT NULL,
  source      TEXT NOT NULL,  -- checkin | scan | skip | transfer | swap | quest | guess
  ref         TEXT NOT NULL,
  amount      INTEGER NOT NULL,
  day         TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  UNIQUE(source, ref)
);
CREATE INDEX IF NOT EXISTS xp_events_wallet_day ON xp_events(wallet, source, day);

CREATE TABLE IF NOT EXISTS quests_claims (
  wallet      TEXT NOT NULL,
  quest_id    TEXT NOT NULL,
  period      TEXT NOT NULL,  -- UTC day or ISO week
  xp          INTEGER NOT NULL,
  bites       INTEGER NOT NULL,
  claimed_at  INTEGER NOT NULL,
  PRIMARY KEY (wallet, quest_id, period)
);

CREATE TABLE IF NOT EXISTS guesses (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  wallet       TEXT NOT NULL,
  network      TEXT NOT NULL,
  pool         TEXT NOT NULL,
  symbol       TEXT NOT NULL,
  direction    TEXT NOT NULL CHECK (direction IN ('up','down')),
  start_price  REAL NOT NULL,
  end_price    REAL,
  status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','won','lost','void')),
  day          TEXT NOT NULL,
  created_at   INTEGER NOT NULL,
  resolved_at  INTEGER
);
CREATE INDEX IF NOT EXISTS guesses_wallet_day ON guesses(wallet, day);
CREATE INDEX IF NOT EXISTS guesses_pending ON guesses(status, created_at);

-- Bites: off-chain soft currency. Balance = SUM(delta).
CREATE TABLE IF NOT EXISTS bites_ledger (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  wallet      TEXT NOT NULL,
  delta       INTEGER NOT NULL,
  reason      TEXT NOT NULL,
  ref         TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  UNIQUE(reason, ref)
);
CREATE INDEX IF NOT EXISTS bites_wallet ON bites_ledger(wallet);

CREATE TABLE IF NOT EXISTS items_owned (
  wallet       TEXT NOT NULL,
  item_id      TEXT NOT NULL,
  asset        TEXT,              -- accessory NFT (devnet) once minted; TODO
  acquired_at  INTEGER NOT NULL,
  PRIMARY KEY (wallet, item_id)
);

-- Jupiter swaps (mainnet). Rows are recorded at order/execute time and verified later on-chain.
CREATE TABLE IF NOT EXISTS swaps (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  wallet        TEXT NOT NULL,
  request_id    TEXT UNIQUE,
  signature     TEXT UNIQUE,
  input_mint    TEXT NOT NULL,
  output_mint   TEXT NOT NULL,
  in_amount     TEXT NOT NULL,     -- raw integer string
  out_amount    TEXT,
  usd_value     REAL,
  fee_bps       INTEGER,
  fee_mint      TEXT,
  fee_received  TEXT,              -- raw amount that actually landed in the referral account
  status        TEXT NOT NULL DEFAULT 'ordered', -- ordered | executed | failed | verified | rejected
  verified      INTEGER NOT NULL DEFAULT 0,
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS swaps_wallet ON swaps(wallet, created_at);

CREATE TABLE IF NOT EXISTS rebates (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  week         TEXT NOT NULL,       -- ISO week, e.g. 2026-W49
  wallet       TEXT NOT NULL,
  fee_mint     TEXT NOT NULL,
  amount       TEXT NOT NULL,       -- raw integer string
  tier_pct     INTEGER NOT NULL,
  status       TEXT NOT NULL DEFAULT 'pending', -- pending | approved | paid | failed
  payout_sig   TEXT,
  created_at   INTEGER NOT NULL,
  UNIQUE(week, wallet, fee_mint)
);

CREATE TABLE IF NOT EXISTS watchlist (
  wallet      TEXT NOT NULL,
  network     TEXT NOT NULL DEFAULT 'solana',
  item        TEXT NOT NULL,         -- token mint address or CoinGecko coin id
  created_at  INTEGER NOT NULL,
  PRIMARY KEY (wallet, network, item)
);

CREATE TABLE IF NOT EXISTS address_book (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  wallet      TEXT NOT NULL,
  label       TEXT NOT NULL,
  address     TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL,
  UNIQUE(wallet, address)
);

CREATE TABLE IF NOT EXISTS alerts (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  wallet             TEXT NOT NULL,
  kind               TEXT NOT NULL,   -- price_above | price_below | change_pct
  network            TEXT NOT NULL DEFAULT 'solana',
  address            TEXT NOT NULL,
  threshold          REAL NOT NULL,
  active             INTEGER NOT NULL DEFAULT 1,
  last_triggered_at  INTEGER,
  created_at         INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS alerts_wallet ON alerts(wallet);

CREATE TABLE IF NOT EXISTS push_tokens (
  token       TEXT PRIMARY KEY,
  wallet      TEXT NOT NULL,
  platform    TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS push_tokens_wallet ON push_tokens(wallet);
