// Fee rebate math. All amounts are raw integer token units (bigint) to avoid float drift.

/** Kibo's referral fee on Jupiter, in basis points (0.5%). */
export const REFERRAL_FEE_BPS = 50;
/** Jupiter keeps this share of the referral fee (20%). */
export const JUPITER_REFERRAL_SHARE_BPS = 2_000;

/** Gross referral fee charged on a swap amount (before Jupiter's cut). */
export function grossReferralFee(amount: bigint, feeBps: number = REFERRAL_FEE_BPS): bigint {
  if (amount < 0n) throw new RangeError('amount must be >= 0');
  return (amount * BigInt(feeBps)) / 10_000n;
}

/** What actually lands in Kibo's referral account after Jupiter keeps 20%. */
export function netReferralFee(grossFee: bigint): bigint {
  if (grossFee < 0n) throw new RangeError('fee must be >= 0');
  return (grossFee * BigInt(10_000 - JUPITER_REFERRAL_SHARE_BPS)) / 10_000n;
}

/**
 * Rebate owed to the user, computed on the fee Kibo ACTUALLY received (already net of Jupiter's share),
 * so a 100% tier can never cost Kibo more than it earned. Rounds down. Optional per-swap cap.
 */
export function computeRebate(feeReceived: bigint, tierPct: number, cap?: bigint): bigint {
  if (feeReceived <= 0n) return 0n;
  if (!Number.isInteger(tierPct) || tierPct < 0 || tierPct > 100) throw new RangeError('tierPct must be 0..100');
  let r = (feeReceived * BigInt(tierPct)) / 100n;
  if (cap !== undefined && r > cap) r = cap;
  return r;
}
