import type { Currency } from "../../utils/currency";

export interface CreatorProfileRow {
  id: string;
  user_id: string;
  display_name: string;
  location: string;
  title: string;
  bio: string | null;
  niches: string[];
  audience_region: string;
  gender: string | null;
  languages: string[];
  status: "draft" | "live";
  avatar_url?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface CreatorSocialRow {
  id: string;
  creator_id: string;
  platform: string;
  handle: string;
  follower_range: string;
  updated_at?: string;
  /** Set when account was verified (e.g. successful API fetch for this handle). */
  verified_at?: string | null;
  /** Fetched follower count from platform API. */
  follower_count?: number | null;
  /** When follower_count was last updated from platform. */
  follower_count_updated_at?: string | null;
  /** Platform user id from OAuth (e.g. Instagram user_id, TikTok open_id). */
  platform_user_id?: string | null;
}

export interface CreatorPackageRow {
  id: string;
  creator_id: string;
  platform: "instagram" | "tiktok";
  activity_type: string;
  quantity: number;
  price_base_ngn: number;
  price_converted: number;
  currency: string;
  is_price_fixed: boolean;
  description: string | null;
  created_at?: string;
}

export type FollowerRangeByPlatform = Partial<
  Record<"instagram" | "tiktok", string>
>;

export interface CreatorProfileProps {
  userId: string;
  creatorId: string;
  initialProfile: CreatorProfileRow | null;
  initialSocial: CreatorSocialRow[];
  initialPackages: CreatorPackageRow[];
  currency: Currency;
  onRefresh: () => void;
  onSaveCreatorProfile?: (data: {
    display_name: string;
    location: string;
    niches: string[];
    audience_region: string;
    gender: string;
  }) => void | Promise<void>;
  /** Fallback display name from account (profile.brandName/fullName) */
  accountDisplayName?: string;
}

export type CreatorProfileTab = "details" | "social" | "packages";
