/**
 * Shared types and route helpers for the app.
 * Kept in a separate file so App.tsx can use Fast Refresh (only default export).
 */

export type Screen =
  | "home"
  | "campaigns"
  | "wallet"
  | "profile"
  | "insights"
  | "campaign-detail"
  | "activity"
  | "creator-requests";

export type AccountType = "creator";

/** Path segment (after /app/) to screen for creators */
const PATH_TO_SCREEN: Record<string, Screen> = {
  home: "home",
  work: "campaigns",
  wallet: "wallet",
  performance: "insights",
  profile: "profile",
  activity: "activity",
  requests: "creator-requests",
};

/** Screen to path segment (after /app/) for creators */
const SCREEN_TO_PATH: Partial<Record<Screen, string>> = {
  home: "home",
  campaigns: "work",
  wallet: "wallet",
  insights: "performance",
  profile: "profile",
  "campaign-detail": "work",
  activity: "activity",
  "creator-requests": "requests",
};

export function screenToPath(
  screen: Screen,
  accountType?: AccountType
): string {
  const segment = SCREEN_TO_PATH[screen] ?? "home";
  return `/app/${segment}`;
}

export function pathToScreen(
  pathname: string,
  accountType?: AccountType
): Screen | null {
  const segment = pathname.replace(/^\/app\/?/, "").split("/")[0];
  if (!segment) return "home";
  const screen = PATH_TO_SCREEN[segment];
  return screen ?? null;
}

export type CampaignType = "request" | "sm_panel" | "contest";

export interface ContestRuleTier {
  rankStart: number;
  rankEnd: number;
  amountNgn: number;
}

export interface ContestRules {
  platform?: string;
  duration_days?: number;
  must_use_sound?: boolean;
  hashtags_optional?: boolean;
  suggested_hashtags?: string[];
  selection_criteria?: string;
  tiers?: ContestRuleTier[];
}

/**
 * NOTE: campaigns table represents EXECUTION CAMPAIGNS only.
 * Strategic campaign intent lives in DTTracker.
 */
export interface Campaign {
  id: string;
  brand: string;
  brandLogo?: string;
  title: string;
  platform: string;
  deliverable: string;
  compensation: number;
  rate?: number;
  timeline: string;
  status: string;
  deadline?: string;
  deadlineISO?: string;
  offerDate?: string;
  /** ISO string for sorting/filtering by when offer or campaign entered the list */
  offerDateISO?: string;
  lastFeedback?: string;
  campaignType?: CampaignType;
  prizePoolTotal?: number;
  contestEndAt?: string;
  contestRules?: ContestRules;
  smPanelActivityType?: string;
  campaignId?: string;
  contestAudience?: "public" | "fans_only";
  postUrl?: string;
  proofAssetUrl?: string;
  /** SM panel: optional story/link proof URL. */
  proofLink?: string;
  smVerificationStatus?: string;
  source?: "standalone" | "dttracker";
  sourceCampaignId?: string;
  metrics?: {
    views?: number;
    likes?: number;
    comments?: number;
    shares?: number;
  };
}

export interface AccountData {
  fullName: string;
  brandName: string;
  email: string;
  phone: string;
  password: string;
  agreeToTerms: boolean;
}

export interface SocialProfile {
  id: string;
  platform: string;
  handle: string;
  followerCount: string;
  isPrimary: boolean;
}

export interface PayoutData {
  country: string;
  payoutMethod: "bank" | "mobile";
  bankName?: string;
  accountNumber?: string;
  accountName?: string;
  mobileMoneyNetwork?: string;
  mobileMoneyNumber?: string;
  mpesaNumber?: string;
  confirmed: boolean;
}

export interface Creator {
  id: string;
  name: string;
  platform: string;
  niche: string;
  followers: number;
  engagement: number;
  avgViews: number;
  rate: number;
  status: "active" | "pending" | "inactive";
  campaigns: number;
  earnings: number;
  availableBalance: number;
  activeCampaigns: number;
}

export interface OfferData {
  brand: string;
  brandLogo?: string;
  campaignTitle: string;
  amount: number;
  counterAmount: number;
  deliverables: string[];
  deadline?: string;
  expiresIn?: string;
}

export interface FeedbackData {
  items: string[];
}

export interface VerificationUpdate {
  type: 'sm_panel' | 'contest' | 'request';
  campaignId: string;
  newStatus: string;
  campaignStatus?: string;
  amount?: number;
  notes?: string;
}
