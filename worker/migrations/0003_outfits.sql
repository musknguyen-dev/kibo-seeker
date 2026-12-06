-- Outfits: what Kibo is wearing (one item per slot) and $KIBO payments used to buy premium items.
CREATE TABLE IF NOT EXISTS outfit_equipped (
  wallet      TEXT NOT NULL,
  slot        TEXT NOT NULL,          -- head | face | neck | back
  item_id     TEXT NOT NULL,
  updated_at  INTEGER NOT NULL,
  PRIMARY KEY (wallet, slot)
);

-- One row per on-chain payment signature, so a $KIBO transfer can only ever buy one item.
CREATE TABLE IF NOT EXISTS kibo_payments (
  signature   TEXT PRIMARY KEY,
  wallet      TEXT NOT NULL,
  item_id     TEXT NOT NULL,
  amount      TEXT NOT NULL,          -- raw token units (6 decimals)
  created_at  INTEGER NOT NULL
);
