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
  /** Example tier breakdown (1st, 2nd, 3rd, 4th–5th, 6th–10th) for display */
  suggestedTiers: { rankStart: number; rankEnd: number; amountNgn: number; label: string }[];
}

const DEFAULT_PLATFORM_FEE_PERCENT = 20;

/**
 * Compute contest pricing: platform fee and amount for creators.
 * Returns suggested tier breakdown (example only; actual tiers come from form).
 */
export function calculateContestPricing(
  input: ContestPricingInput
): ContestPricingResult {
  const prizePoolNgn = Math.max(0, input.prizePoolNgn);
  const platformFeePercent = input.platformFeePercent ?? DEFAULT_PLATFORM_FEE_PERCENT;
  const platformFeeNgn = Math.round(prizePoolNgn * (platformFeePercent / 100));
  const forCreatorsNgn = Math.round(prizePoolNgn - platformFeeNgn);

  // Suggested tier example: 1st, 2nd, 3rd, 4th–5th, 6th–10th (sum ≈ forCreatorsNgn)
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

function getSuggestedTiers(forCreatorsNgn: number): ContestPricingResult["suggestedTiers"] {
  if (forCreatorsNgn <= 0) {
    return [
      { rankStart: 1, rankEnd: 1, amountNgn: 0, label: "1st" },
      { rankStart: 2, rankEnd: 2, amountNgn: 0, label: "2nd" },
      { rankStart: 3, rankEnd: 3, amountNgn: 0, label: "3rd" },
    ];
  }
  // Distribute: 1st ~25%, 2nd ~19%, 3rd ~15%, 4th–5th ~10% each, 6th–10th ~4% each
  const t1 = Math.round(forCreatorsNgn * 0.25);
  const t2 = Math.round(forCreatorsNgn * 0.19);
  const t3 = Math.round(forCreatorsNgn * 0.15);
  const t4 = Math.round(forCreatorsNgn * 0.10);
  const t5 = Math.round(forCreatorsNgn * 0.04);
  return [
    { rankStart: 1, rankEnd: 1, amountNgn: t1, label: "1st" },
    { rankStart: 2, rankEnd: 2, amountNgn: t2, label: "2nd" },
    { rankStart: 3, rankEnd: 3, amountNgn: t3, label: "3rd" },
    { rankStart: 4, rankEnd: 5, amountNgn: t4, label: "4th–5th" },
    { rankStart: 6, rankEnd: 10, amountNgn: t5, label: "6th–10th" },
  ];
}

export function formatContestNgn(amount: number): string {
  return `₦${amount.toLocaleString("en-NG")}`;
}
