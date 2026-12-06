-- Gacha pulls. A row is reserved (pending) before anything is charged, so the daily limit can't be raced;
-- it's completed with the rolled tier and prize, or deleted if the payment fails.
CREATE TABLE IF NOT EXISTS gacha_pulls (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  wallet      TEXT NOT NULL,
  pack_id     TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'pending', -- pending | done
  tier        TEXT,
  prize       TEXT,                            -- JSON
  pity        INTEGER NOT NULL DEFAULT 0,
  payment     TEXT,                            -- bites ledger ref or on-chain signature
  signature   TEXT,                            -- KIBO payout tx, if any
  created_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS gacha_pulls_wallet ON gacha_pulls(wallet, pack_id, id);
