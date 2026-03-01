import { useQuery } from "@tanstack/react-query";
import { supabase } from "../utils/supabase/client";

const ADMIN_FUNCTION_BASE = `${
  import.meta.env.VITE_SUPABASE_URL
}/functions/v1/make-server-8061e72e`;
const ADMIN_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? "";

// ── Helpers ──────────────────────────────────────────────────────────────────

async function getValidToken(): Promise<string> {
  const { error } = await supabase.auth.getUser();
  if (error) await supabase.auth.refreshSession();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error("Session expired");
  return session.access_token;
}

async function adminFetch<T = unknown>(path: string, init?: RequestInit): Promise<T> {
  const token = await getValidToken();
  const res = await fetch(`${ADMIN_FUNCTION_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      apikey: ADMIN_ANON_KEY,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error ?? `Admin request failed (${res.status})`);
  return json as T;
}

// ── Query Key Factories ──────────────────────────────────────────────────────

export const adminKeys = {
  all: ["admin"] as const,
  stats: () => [...adminKeys.all, "stats"] as const,
  metrics: () => [...adminKeys.all, "metrics"] as const,
  users: (page: number) => [...adminKeys.all, "users", page] as const,
  campaigns: () => [...adminKeys.all, "campaigns"] as const,
  referrals: () => [...adminKeys.all, "referrals"] as const,
  withdrawals: () => [...adminKeys.all, "withdrawals"] as const,
  analytics: () => [...adminKeys.all, "analytics"] as const,
  settings: () => [...adminKeys.all, "settings"] as const,
  apiStatus: () => [...adminKeys.all, "apiStatus"] as const,
};

// ── Types ────────────────────────────────────────────────────────────────────

export interface AdminStats {
  totalUsers: number;
  newUsersToday: number;
  activeCampaigns: number;
  totalVolume: number;
  recentUsers: {
    full_name: string | null;
    email: string | null;
    account_type: string | null;
    created_at: string;
  }[];
}

export interface AdminMetrics {
  totalAccounts: number;
  totalCampaigns: number;
  totalCreators: number;
  totalViews: number;
  avgEngagement: number;
  totalSpentOnCampaigns: number;
  totalWithdrawals: number;
}

export interface AdminUserRow {
  user_id: string;
  full_name?: string | null;
  brand_name?: string | null;
  email?: string | null;
  account_type?: string | null;
  status?: string | null;
  force_logout_version?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface AdminCampaignSummary {
  campaign_id: string;
  brand: string;
  title: string;
  platform: string;
  compensation?: number | null;
}

export interface ReferralRow {
  id: string;
  referrer_email: string | null;
  referrer_name: string | null;
  referred_email: string | null;
  referred_name: string | null;
  status: string;
  created_at: string;
  earned_from_referred: number;
}

export interface ReferralsData {
  totalReferrals: number;
  totalReferrers: number;
  totalEarnings: number;
  referrals: ReferralRow[];
}

export interface WithdrawalRow {
  id: string;
  user_id: string;
  amount: number;
  currency: string;
  status: string;
  paystack_reference: string | null;
  note: string | null;
  created_at: string;
  processed_at: string | null;
  bank?: {
    bank_name: string;
    account_number: string;
    account_name: string;
  } | null;
  profile?: {
    full_name: string | null;
    email: string | null;
  } | null;
}

export interface PlatformSettings {
  platform_fee_percentage: number;
  min_withdrawal_amount: number;
  auto_approval_threshold: number;
  tiktok_api_configured: boolean;
  instagram_api_configured: boolean;
  youtube_api_configured: boolean;
  dttracker_api_configured: boolean;
}

export interface UserProfile {
  user_id: string;
  full_name: string | null;
  email: string | null;
  account_type: string | null;
  created_at: string;
}

// ── Hooks ────────────────────────────────────────────────────────────────────

/** Dashboard overview stats (counts + recent signups) */
export function useAdminStats() {
  return useQuery({
    queryKey: adminKeys.stats(),
    queryFn: async (): Promise<AdminStats> => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayIso = today.toISOString();

      const [
        { count: usersCount },
        { count: todayCount },
        { count: campaignCount },
        { data: ledgerData },
        { data: recent },
      ] = await Promise.all([
        supabase.from("profiles").select("*", { count: "exact", head: true }),
        supabase
          .from("profiles")
          .select("*", { count: "exact", head: true })
          .gte("created_at", todayIso),
        supabase.from("campaigns").select("*", { count: "exact", head: true }),
        supabase.from("wallet_ledger").select("amount"),
        supabase
          .from("profiles")
          .select("full_name, email, account_type, created_at")
          .order("created_at", { ascending: false })
          .limit(5),
      ]);

      const totalVolume = (ledgerData || []).reduce(
        (sum: number, row: any) => sum + Math.abs(Number(row.amount) || 0),
        0,
      );

      return {
        totalUsers: usersCount || 0,
        newUsersToday: todayCount || 0,
        activeCampaigns: campaignCount || 0,
        totalVolume,
        recentUsers: recent || [],
      };
    },
  });
}

/** Extended metrics from edge function */
export function useAdminMetrics() {
  return useQuery({
    queryKey: adminKeys.metrics(),
    queryFn: async (): Promise<AdminMetrics> => {
      const result = await adminFetch<AdminMetrics>("/admin/stats");
      return {
        totalAccounts: result.totalAccounts ?? 0,
        totalCampaigns: result.totalCampaigns ?? 0,
        totalCreators: result.totalCreators ?? 0,
        totalViews: result.totalViews ?? 0,
        avgEngagement: result.avgEngagement ?? 0,
        totalSpentOnCampaigns: result.totalSpentOnCampaigns ?? 0,
        totalWithdrawals: result.totalWithdrawals ?? 0,
      };
    },
  });
}

/** Admin users list from edge function */
export function useAdminUsers() {
  return useQuery({
    queryKey: adminKeys.users(0),
    queryFn: async (): Promise<AdminUserRow[]> => {
      const result = await adminFetch<{ users: AdminUserRow[] }>("/admin/users");
      return result.users ?? [];
    },
  });
}

/** Paginated user profiles from Supabase directly */
export function useUserProfiles(page: number, pageSize = 20) {
  return useQuery({
    queryKey: [...adminKeys.all, "profiles", page, pageSize],
    queryFn: async (): Promise<{ users: UserProfile[]; totalCount: number }> => {
      const [{ count }, { data, error }] = await Promise.all([
        supabase.from("profiles").select("*", { count: "exact", head: true }),
        supabase
          .from("profiles")
          .select("user_id, full_name, email, account_type, created_at")
          .order("created_at", { ascending: false })
          .range(page * pageSize, (page + 1) * pageSize - 1),
      ]);
      if (error) throw error;
      return { users: data || [], totalCount: count || 0 };
    },
    placeholderData: (prev) => prev, // keep previous data while fetching next page
  });
}

/** Campaign list */
export function useAdminCampaigns() {
  return useQuery({
    queryKey: adminKeys.campaigns(),
    queryFn: async (): Promise<AdminCampaignSummary[]> => {
      const { data, error } = await supabase
        .from("campaigns")
        .select("campaign_id, brand, title, platform, compensation")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as AdminCampaignSummary[];
    },
  });
}

/** Referral data from edge function */
export function useAdminReferrals() {
  return useQuery({
    queryKey: adminKeys.referrals(),
    queryFn: async (): Promise<ReferralsData> => {
      const result = await adminFetch<any>("/admin/referrals");
      return {
        totalReferrals: result.totalReferrals ?? 0,
        totalReferrers: result.totalReferrers ?? 0,
        totalEarnings: Number(result.totalEarnings) || 0,
        referrals: result.referrals ?? [],
      };
    },
  });
}

/** Pending withdrawals from edge function */
export function useAdminWithdrawals() {
  return useQuery({
    queryKey: adminKeys.withdrawals(),
    queryFn: async (): Promise<WithdrawalRow[]> => {
      const result = await adminFetch<{ withdrawals: WithdrawalRow[] }>(
        "/admin/withdrawals?status=pending",
      );
      return result.withdrawals ?? [];
    },
  });
}

/** Analytics metrics from edge function (same as metrics but separate cache) */
export function useAdminAnalytics() {
  return useQuery({
    queryKey: adminKeys.analytics(),
    queryFn: async (): Promise<AdminMetrics> => {
      const result = await adminFetch<AdminMetrics>("/admin/stats");
      return {
        totalAccounts: result.totalAccounts ?? 0,
        totalCampaigns: result.totalCampaigns ?? 0,
        totalCreators: result.totalCreators ?? 0,
        totalViews: result.totalViews ?? 0,
        avgEngagement: result.avgEngagement ?? 0,
        totalSpentOnCampaigns: result.totalSpentOnCampaigns ?? 0,
        totalWithdrawals: result.totalWithdrawals ?? 0,
      };
    },
  });
}

/** Platform settings */
export function useAdminSettings() {
  return useQuery({
    queryKey: adminKeys.settings(),
    queryFn: async (): Promise<PlatformSettings> => {
      const { data: settingsData, error } = await supabase
        .from("platform_settings")
        .select("value")
        .eq("key", "admin_platform")
        .maybeSingle();
      if (error) throw error;

      const v = (settingsData?.value || {}) as Record<string, number | undefined>;

      // Also fetch API status
      let apiStatus = { tiktok: false, instagram: false, youtube: false, dttracker: false };
      try {
        apiStatus = await adminFetch<typeof apiStatus>("/admin/api-status");
      } catch {
        // API status check is best-effort
      }

      return {
        platform_fee_percentage: v.platform_fee_percentage ?? 15,
        min_withdrawal_amount: v.min_withdrawal_amount ?? 5000,
        auto_approval_threshold: v.auto_approval_threshold ?? 80,
        tiktok_api_configured: apiStatus.tiktok || false,
        instagram_api_configured: apiStatus.instagram || false,
        youtube_api_configured: apiStatus.youtube || false,
        dttracker_api_configured: apiStatus.dttracker || false,
      };
    },
  });
}

// ── Mutations helper ─────────────────────────────────────────────────────────

export { adminFetch, getValidToken };
