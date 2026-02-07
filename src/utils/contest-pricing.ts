/**
 * Contest pricing (Naira): prize pool, platform fee %, amount for creators, suggested tiers.
 */

export interface ContestPricingInput {
  prizePoolNgn: number;
  platformFeePercent?: number;
}

export interface ContestPricingResult {
  prizePoolNgn: number;
  platformFeePercent: number;
  platformFeeNgn: number;
  forCreatorsNgn: number;
  currency: "NGN";
  /** Example tier breakdown (1st, 2nd, 3rd, 4th–20th) for display */
  suggestedTiers: {
    rankStart: number;
    rankEnd: number;
    amountNgn: number;
    label: string;
  }[];
}

const DEFAULT_PLATFORM_FEE_PERCENT = 10;

/** Minimum prize pool (NGN) for contests. */
export const MIN_PRIZE_POOL_NGN = 300_000;

/** Percentage model: 1st 25%, 2nd 15%, 3rd 10%, 4th–20th split remaining 50% equally (17 places). */
export const CONTEST_TIER_PERCENTS = [
  { rankStart: 1, rankEnd: 1, percent: 25 },
  { rankStart: 2, rankEnd: 2, percent: 15 },
  { rankStart: 3, rankEnd: 3, percent: 10 },
  { rankStart: 4, rankEnd: 20, percent: 50 / 17 }, // ~2.941176% each
] as const;

export interface ContestTierRow {
  rankStart: number;
  rankEnd: number;
  amountNgn: number;
}

/**
 * Build contest tiers from prize pool (after platform fee) using the fixed percentage model.
 * Returns tiers in DB format: { rankStart, rankEnd, amountNgn }[].
 */
export function getContestTiersFromPrizePool(
  prizePoolNgn: number,
  platformFeePercent?: number
): ContestTierRow[] {
  const pool = Math.max(0, prizePoolNgn);
  const feePct = platformFeePercent ?? DEFAULT_PLATFORM_FEE_PERCENT;
  const forCreatorsNgn = Math.round(pool * (1 - feePct / 100));
  if (forCreatorsNgn <= 0) {
    return CONTEST_TIER_PERCENTS.map(({ rankStart, rankEnd }) => ({
      rankStart,
      rankEnd,
      amountNgn: 0,
    }));
  }
  return CONTEST_TIER_PERCENTS.map(({ rankStart, rankEnd, percent }) => {
    let amountNgn: number;
    if (rankStart === 4 && rankEnd === 20) {
      // Split remaining 50% equally among 17 places
      const remaining50Percent = forCreatorsNgn * 0.5;
      amountNgn = Math.round(remaining50Percent / 17);
    } else {
      amountNgn = Math.round(forCreatorsNgn * (percent / 100));
    }
    return {
      rankStart,
      rankEnd,
      amountNgn,
    };
  });
}

/**
 * Compute contest pricing: platform fee and amount for creators.
 * Returns suggested tier breakdown (same percentage model as getContestTiersFromPrizePool).
 */
export function calculateContestPricing(
  input: ContestPricingInput
): ContestPricingResult {
  const prizePoolNgn = Math.max(0, input.prizePoolNgn);
  const platformFeePercent =
    input.platformFeePercent ?? DEFAULT_PLATFORM_FEE_PERCENT;
  const platformFeeNgn = Math.round(prizePoolNgn * (platformFeePercent / 100));
  const forCreatorsNgn = Math.round(prizePoolNgn - platformFeeNgn);

  const suggestedTiers = getSuggestedTiers(forCreatorsNgn);

  return {
    prizePoolNgn,
    platformFeePercent,
    platformFeeNgn,
    forCreatorsNgn,
    currency: "NGN",
    suggestedTiers,
  };
}

const TIER_LABELS: Record<string, string> = {
  "1-1": "1st",
  "2-2": "2nd",
  "3-3": "3rd",
  "4-20": "4th–20th",
};

function getSuggestedTiers(
  forCreatorsNgn: number
): ContestPricingResult["suggestedTiers"] {
  if (forCreatorsNgn <= 0) {
    return CONTEST_TIER_PERCENTS.map(({ rankStart, rankEnd }) => ({
      rankStart,
      rankEnd,
      amountNgn: 0,
      label:
        TIER_LABELS[`${rankStart}-${rankEnd}`] ?? `${rankStart}–${rankEnd}`,
    }));
  }
  return CONTEST_TIER_PERCENTS.map(({ rankStart, rankEnd, percent }) => {
    let amountNgn: number;
    if (rankStart === 4 && rankEnd === 20) {
      // Split remaining 50% equally among 17 places
      const remaining50Percent = forCreatorsNgn * 0.5;
      amountNgn = Math.round(remaining50Percent / 17);
    } else {
      amountNgn = Math.round(forCreatorsNgn * (percent / 100));
    }
    return {
      rankStart,
      rankEnd,
      amountNgn,
      label:
        TIER_LABELS[`${rankStart}-${rankEnd}`] ?? `${rankStart}–${rankEnd}`,
    };
  });
}

export function formatContestNgn(amount: number): string {
  return `₦${amount.toLocaleString("en-NG")}`;
}
