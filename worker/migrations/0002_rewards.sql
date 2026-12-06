-- Rewards: Bites → in-game boosts, devnet tokens ($KIBO, SOL), and one-time level drops.
-- A row is reserved BEFORE Bites are debited or anything is sent, so per-period limits can't be raced.
CREATE TABLE IF NOT EXISTS reward_redemptions (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  wallet      TEXT NOT NULL,
  reward_id   TEXT NOT NULL,
  period      TEXT NOT NULL,             -- UTC day, ISO week, or 'once'
  cost        INTEGER NOT NULL,          -- Bites spent (0 for level drops)
  status      TEXT NOT NULL DEFAULT 'pending', -- pending | done | refunded
  result      TEXT,                      -- JSON: what the user got
  signature   TEXT,                      -- devnet payout tx, if any
  created_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS reward_redemptions_wallet ON reward_redemptions(wallet, reward_id, period);
