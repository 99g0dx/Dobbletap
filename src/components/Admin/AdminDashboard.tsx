import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Users,
  TrendingUp,
  DollarSign,
  UserPlus,
  Search,
  X,
  Eye,
  Percent,
  Wallet,
  Banknote,
  LayoutDashboard,
  Trophy,
  CheckSquare,
  Inbox,
  ChevronLeft,
  ChevronRight,
  ShieldBan,
  LogOut,
  Trash2,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { supabase } from "../../utils/supabase/client";
import { formatCurrency } from "../../utils/currency";
import { toast } from "sonner";
import { ContestReviewPanel } from "./ContestReviewPanel";
import { SMPanelReviewPanel } from "./SMPanelReviewPanel";
import { AdminRequestsPanel } from "./AdminRequestsPanel";

interface AdminCampaignSummary {
  campaign_id: string;
  brand: string;
  title: string;
  platform: string;
  compensation?: number | null;
}

interface AdminCreatorSearchResult {
  user_id: string;
  email: string;
  full_name?: string | null;
  display_name: string;
  platforms: { platform: string; handle: string }[];
  tier?: string;
}

interface SelectedCreator {
  email: string;
  display_name?: string;
}

interface AdminUserRow {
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

const ADMIN_FUNCTION_BASE = `${
  import.meta.env.VITE_SUPABASE_URL
}/functions/v1/make-server-8061e72e`;
const ADMIN_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? "";

export const AdminDashboard: React.FC = () => {
  const [stats, setStats] = useState({
    totalUsers: 0,
    newUsersToday: 0,
    activeCampaigns: 0,
    totalVolume: 0,
  });
  const [metrics, setMetrics] = useState<{
    totalAccounts: number;
    totalCampaigns: number;
    totalCreators: number;
    totalViews: number;
    avgEngagement: number;
    totalSpentOnCampaigns: number;
    totalWithdrawals: number;
  } | null>(null);
  const [recentUsers, setRecentUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [adminUsers, setAdminUsers] = useState<AdminUserRow[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [adminCampaigns, setAdminCampaigns] = useState<AdminCampaignSummary[]>(
    [],
  );
  const [campaignsLoading, setCampaignsLoading] = useState(false);
  const [offerCampaignId, setOfferCampaignId] = useState("");
  const [offerRate, setOfferRate] = useState("");
  const [offerDeadline, setOfferDeadline] = useState("");
  const [sendingOffer, setSendingOffer] = useState(false);
  const [userActionLoading, setUserActionLoading] = useState<string | null>(
    null,
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<
    AdminCreatorSearchResult[]
  >([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [selectedCreators, setSelectedCreators] = useState<SelectedCreator[]>(
    [],
  );
  const [csvError, setCsvError] = useState("");
  const [activeTab, setActiveTab] = useState<
    "overview" | "contest-review" | "sm-panel-review" | "requests"
  >("overview");
  const [userListPage, setUserListPage] = useState(0);
  const [adminAccessDenied, setAdminAccessDenied] = useState(false);
  const [adminAccessDenialDetail, setAdminAccessDenialDetail] = useState<
    string | null
  >(null);
  const navigate = useNavigate();

  const USERS_PER_PAGE = 10;
  const userListTotalPages = Math.max(
    1,
    Math.ceil(adminUsers.length / USERS_PER_PAGE),
  );
  const userListCurrentPage = Math.min(userListPage, userListTotalPages - 1);
  const paginatedAdminUsers = adminUsers.slice(
    userListCurrentPage * USERS_PER_PAGE,
    (userListCurrentPage + 1) * USERS_PER_PAGE,
  );

  const fetchStats = useCallback(async () => {
    setLoading(true);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayIso = today.toISOString();

    try {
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

      setStats({
        totalUsers: usersCount || 0,
        newUsersToday: todayCount || 0,
        activeCampaigns: campaignCount || 0,
        totalVolume,
      });
      setRecentUsers(recent || []);
      setLoading(false);
    } catch (error) {
      console.error("Error fetching admin stats:", error);
      toast.error("Failed to load overview stats");
      setLoading(false);
    }

    // Load metrics in background (do not block overview cards)
    (async () => {
      try {
        const token = await getValidToken().catch(() => null);
        if (token) {
          const result = await fetch(`${ADMIN_FUNCTION_BASE}/admin/stats`, {
            headers: {
              Authorization: `Bearer ${token}`,
              apikey: ADMIN_ANON_KEY,
            },
          }).then((r) => r.json());
          if (result.totalAccounts != null) {
            setMetrics({
              totalAccounts: result.totalAccounts ?? 0,
              totalCampaigns: result.totalCampaigns ?? 0,
              totalCreators: result.totalCreators ?? 0,
              totalViews: result.totalViews ?? 0,
              avgEngagement: result.avgEngagement ?? 0,
              totalSpentOnCampaigns: result.totalSpentOnCampaigns ?? 0,
              totalWithdrawals: result.totalWithdrawals ?? 0,
            });
          }
        }
      } catch (_) {
        setMetrics(null);
      }
    })();
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const getValidToken = async (): Promise<string> => {
    // getSession() can return a stale cached token; getUser() forces a server
    // round-trip which auto-refreshes an expired token and updates the cache.
    const { error } = await supabase.auth.getUser();
    if (error) {
      // If getUser fails, try explicit refresh
      await supabase.auth.refreshSession();
    }
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.access_token) throw new Error("Session expired");
    return session.access_token;
  };

  const adminFetch = async (path: string, options: RequestInit = {}) => {
    const token = await getValidToken();
    const mergedHeaders = {
      Authorization: `Bearer ${token}`,
      apikey: ADMIN_ANON_KEY,
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    };
    const res = await fetch(`${ADMIN_FUNCTION_BASE}${path}`, {
      ...options,
      headers: mergedHeaders,
    });
    const result = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(result?.error ?? "Admin request failed");
    }
    return result;
  };

  const fetchAdminUsers = async () => {
    setUsersLoading(true);
    try {
      const token = await getValidToken().catch(() => null);
      if (!token) {
        toast.error("Please sign in to view admin users");
        setAdminUsers([]);
        return;
      }
      const res = await fetch(`${ADMIN_FUNCTION_BASE}/admin/users`, {
        headers: {
          Authorization: `Bearer ${token}`,
          apikey: ADMIN_ANON_KEY,
          "Content-Type": "application/json",
        },
      });
      const result = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setAdminAccessDenied(true);
        setAdminAccessDenialDetail(
          result?.detail ??
            "Ensure your profile has role = 'admin' in Supabase (Table Editor → profiles).",
        );
        toast.error("You don't have admin access");
        setAdminUsers([]);
        return;
      }
      setAdminAccessDenied(false);
      setAdminAccessDenialDetail(null);
      if (!res.ok) {
        const msg = result?.error ?? "Failed to load admin users";
        toast.error(msg);
        setAdminUsers([]);
        return;
      }
      setAdminUsers(result.users ?? []);
    } catch (error) {
      console.error("Admin users fetch failed:", error);
      toast.error("Failed to load admin users");
      setAdminUsers([]);
    } finally {
      setUsersLoading(false);
    }
  };

  const fetchAdminCampaigns = useCallback(async () => {
    setCampaignsLoading(true);
    try {
      const { data, error } = await supabase
        .from("campaigns")
        .select("campaign_id, brand, title, platform, compensation")
        .order("created_at", { ascending: false });
      if (error) throw error;
      setAdminCampaigns((data ?? []) as AdminCampaignSummary[]);
    } catch (e) {
      console.error("Fetch admin campaigns error:", e);
      toast.error("Failed to load campaigns");
      setAdminCampaigns([]);
    } finally {
      setCampaignsLoading(false);
    }
  }, []);

  // Load admin users and campaigns in background (don't block initial render)
  useEffect(() => {
    Promise.all([fetchAdminUsers(), fetchAdminCampaigns()]).catch(() => {});
  }, [fetchAdminCampaigns]);

  const fetchSearchCreators = useCallback(async () => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults([]);
      return;
    }
    setSearchLoading(true);
    setCsvError("");
    try {
      const params = new URLSearchParams({ q, limit: "30" });
      const result = await adminFetch(
        `/admin/creators/search?${params.toString()}`,
      );
      setSearchResults(result.creators ?? []);
    } catch (err) {
      console.error("Search creators error:", err);
      toast.error("Search failed");
      setSearchResults([]);
    } finally {
      setSearchLoading(false);
    }
  }, [searchQuery]);

  const addCreatorFromSearch = (r: AdminCreatorSearchResult) => {
    setSelectedCreators((prev) =>
      prev.some((c) => c.email === r.email)
        ? prev
        : [...prev, { email: r.email, display_name: r.display_name }],
    );
  };

  const removeCreator = (email: string) => {
    setSelectedCreators((prev) => prev.filter((c) => c.email !== email));
  };

  const addFromCsv = (text: string) => {
    setCsvError("");
    const lines = text
      .split(/[\r\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const emails: string[] = [];
    for (const line of lines) {
      const parts = line.split(/[,\t]/).map((s) => s.trim());
      const email = parts.find((p) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p));
      if (email) emails.push(email);
    }
    if (emails.length === 0) {
      setCsvError("No valid emails found in pasted content.");
      return;
    }
    setSelectedCreators((prev) => {
      const set = new Set(prev.map((c) => c.email.toLowerCase()));
      const next = [...prev];
      for (const e of emails) {
        if (!set.has(e.toLowerCase())) {
          set.add(e.toLowerCase());
          next.push({ email: e, display_name: undefined });
        }
      }
      return next;
    });
  };

  const handleSendOfferBulk = async () => {
    const campaignId = offerCampaignId.trim();
    const rate = Number(offerRate);
    if (!campaignId || !Number.isFinite(rate) || rate < 0) {
      toast.error("Select a campaign and enter a valid offer rate (NGN).");
      return;
    }
    if (selectedCreators.length === 0) {
      toast.error("Add at least one creator.");
      return;
    }
    setSendingOffer(true);
    try {
      const result = await adminFetch("/admin/send-offer-bulk", {
        method: "POST",
        body: JSON.stringify({
          campaignId,
          creators: selectedCreators.map((c) => ({ email: c.email })),
          rate,
          deadline: offerDeadline.trim() || undefined,
        }),
      });
      const sent = result.sent ?? 0;
      const skipped = result.skipped ?? 0;
      toast.success(
        `Offers sent: ${sent}${skipped ? `, skipped: ${skipped}` : ""}`,
      );
      setSelectedCreators([]);
      setOfferRate("");
      setOfferDeadline("");
    } catch (err) {
      console.error("Send offer bulk error:", err);
      toast.error(err instanceof Error ? err.message : "Failed to send offers");
    } finally {
      setSendingOffer(false);
    }
  };

  const runAdminUserAction = async (
    path: string,
    method: RequestInit["method"],
  ) => {
    const url = `/admin/users/${path}`;
    await adminFetch(url, { method });
  };

  const handleToggleBan = async (user: AdminUserRow) => {
    if (!user.user_id) return;
    setUserActionLoading(user.user_id);
    try {
      const action = user.status === "banned" ? "unban" : "ban";
      await runAdminUserAction(`${user.user_id}/${action}`, "POST");
      toast.success(
        `${user.email ?? user.full_name ?? "User"} ${
          action === "ban" ? "banned" : "reinstated"
        }`,
      );
      fetchAdminUsers();
    } catch (err) {
      console.error("Ban toggle failed:", err);
      toast.error("Could not change ban state");
    } finally {
      setUserActionLoading(null);
    }
  };

  const handleForceLogout = async (userId: string) => {
    if (!userId) return;
    setUserActionLoading(userId);
    try {
      await runAdminUserAction(`${userId}/force-logout`, "POST");
      toast.success("Forced logout issued");
    } catch (err) {
      console.error("Force logout failed:", err);
      toast.error("Could not force logout");
    } finally {
      setUserActionLoading(null);
    }
  };

  const handleDeleteUser = async (user: AdminUserRow) => {
    if (!user.user_id) return;
    if (!window.confirm("Delete this account? This cannot be undone.")) return;
    setUserActionLoading(user.user_id);
    try {
      await runAdminUserAction(user.user_id, "DELETE");
      toast.success("User deleted");
      fetchAdminUsers();
    } catch (err) {
      console.error("Delete user failed:", err);
      toast.error("Failed to delete user");
    } finally {
      setUserActionLoading(null);
    }
  };

  const coreCards = [
    {
      label: "Total Users",
      value: stats.totalUsers,
      icon: Users,
      color: "text-blue-400",
    },
    {
      label: "New Today",
      value: `+${stats.newUsersToday}`,
      icon: UserPlus,
      color: "text-emerald-400",
    },
    {
      label: "Active Campaigns",
      value: stats.activeCampaigns,
      icon: TrendingUp,
      color: "text-purple-400",
    },
    {
      label: "Total Volume",
      value: `₦${stats.totalVolume.toLocaleString()}`,
      icon: DollarSign,
      color: "text-amber-400",
    },
  ];

  const metricsCards = metrics
    ? [
        {
          label: "Creators",
          value: metrics.totalCreators,
          icon: UserPlus,
          color: "text-emerald-400",
        },
        {
          label: "Total Views",
          value: metrics.totalViews.toLocaleString(),
          icon: Eye,
          color: "text-cyan-400",
        },
        {
          label: "Avg Engagement",
          value: `${metrics.avgEngagement}%`,
          icon: Percent,
          color: "text-violet-400",
        },
        {
          label: "Spent",
          value: formatCurrency(metrics.totalSpentOnCampaigns),
          icon: Wallet,
          color: "text-amber-400",
        },
        {
          label: "Withdrawals",
          value: formatCurrency(metrics.totalWithdrawals),
          icon: Banknote,
          color: "text-rose-400",
        },
      ]
    : [];

  const typeBadge = (type: string | null) => {
    const t = type || "creator";
    const styles: Record<string, string> = {
      creator: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
      agency: "bg-purple-500/10 text-purple-400 border-purple-500/20",
      brand: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    };
    return styles[t] || styles.creator;
  };

  const statusBadge = (status: string | null) => {
    const value = status ?? "active";
    const map: Record<string, string> = {
      active: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30",
      banned: "bg-red-500/10 text-red-300 border-red-500/30",
    };
    return map[value] || "bg-white/5 text-slate-400 border-white/10";
  };

  const tabs = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "contest-review", label: "Contest Review", icon: Trophy },
    { id: "sm-panel-review", label: "SM Panel Review", icon: CheckSquare },
    { id: "requests", label: "Creator Requests", icon: Inbox },
  ];

  return (
    <div className="space-y-6">
      {adminAccessDenied && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3">
          <div className="flex items-center gap-2 text-red-400 min-w-0">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <p className="text-sm">
              {adminAccessDenialDetail ??
                "Admin API returned Unauthorized. Ensure your profile has role = 'admin' in Supabase (Table Editor → profiles)."}{" "}
              If you just updated it, click Refresh.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              fetchAdminUsers();
              fetchAdminCampaigns();
            }}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium bg-white/10 text-white hover:bg-white/20 shrink-0"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
        </div>
      )}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold mb-1">
            {activeTab === "overview"
              ? "Platform Overview"
              : activeTab === "contest-review"
                ? "Contest Review"
                : activeTab === "sm-panel-review"
                  ? "SM Panel Review"
                  : "Creator Requests"}
          </h1>
          <p className="text-sm text-zinc-500">
            {activeTab === "overview"
              ? "Welcome back, Admin. Here's what's happening today."
              : activeTab === "contest-review"
                ? "Review and verify contest entries"
                : activeTab === "sm-panel-review"
                  ? "Review and verify SM panel task submissions"
                  : "Review brand requests sent to creators"}
          </p>
        </div>
        {activeTab === "overview" && (
          <button
            type="button"
            onClick={() => fetchStats()}
            disabled={loading}
            className="text-xs font-semibold uppercase tracking-wider text-slate-400 border border-white/[0.08] px-3 py-1.5 rounded-full hover:border-white/20 disabled:opacity-40 shrink-0"
          >
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        )}
      </div>

      {/* Tabs: 2x2 grid on mobile, horizontal on md+ */}
      <div
        role="tablist"
        aria-label="Dashboard sections"
        className="md:flex md:items-center md:gap-6 md:border-b md:border-white/[0.06] md:overflow-visible md:h-9"
      >
        <div className="grid grid-cols-2 gap-2 md:contents">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                id={`tab-${tab.id}`}
                aria-controls={`panel-${tab.id}`}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`
                  flex items-center justify-center gap-2 rounded-xl px-4 py-3.5 text-sm font-medium transition-all
                  min-h-[44px] touch-manipulation
                  md:rounded-none md:justify-start md:px-0 md:py-0 md:min-h-0 md:pb-2.5 md:border-b-2 md:-mb-px
                  ${
                    isActive
                      ? "bg-white/10 text-white border border-white/20 md:bg-transparent md:border-transparent md:border-white"
                      : "bg-white/[0.04] text-zinc-500 border border-transparent hover:bg-white/[0.06] hover:text-zinc-300 md:border-transparent md:hover:bg-transparent"
                  }
                `}
              >
                <Icon className="w-4 h-4 flex-shrink-0 md:w-4 md:h-4" />
                <span className="text-left md:whitespace-nowrap">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === "overview" && (
        <div
          role="tabpanel"
          id="panel-overview"
          aria-labelledby="tab-overview"
          className="contents"
        >
          <section className="space-y-3">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {coreCards.map((card, i) => (
                <div
                  key={i}
                  className="bg-white/[0.02] border border-white/[0.06] rounded-xl p-4"
                >
                  <div className="flex items-center gap-2 mb-2">
                    <card.icon className={`w-4 h-4 ${card.color}`} />
                    <p className="text-xs text-zinc-500 font-medium">
                      {card.label}
                    </p>
                  </div>
                  <p className="text-xl font-semibold">{card.value}</p>
                </div>
              ))}
            </div>

            {metricsCards.length > 0 && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  {metricsCards.map((card, i) => (
                    <div
                      key={i}
                      className="bg-white/[0.02] border border-white/[0.06] rounded-xl p-3"
                    >
                      <div className="flex items-center gap-2 mb-1.5">
                        <card.icon className={`w-3.5 h-3.5 ${card.color}`} />
                        <p className="text-xs text-zinc-500 font-medium">
                          {card.label}
                        </p>
                      </div>
                      <p className="text-lg font-semibold">{card.value}</p>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-zinc-500 mt-2">
                  <button
                    type="button"
                    onClick={() => navigate("/admin/analytics")}
                    className="text-blue-400 hover:text-blue-300 underline"
                  >
                    View full analytics
                  </button>
                </p>
              </>
            )}
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
            <div className="lg:col-span-3 bg-white/[0.02] border border-white/[0.06] rounded-xl p-5">
              <h3 className="text-sm font-medium mb-1">Send campaign</h3>
              <p className="text-xs text-zinc-500 mb-4">
                Select a campaign, add creators, set offer rate, then send.
              </p>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">
                    Campaign
                  </label>
                  <select
                    value={offerCampaignId}
                    onChange={(e) => setOfferCampaignId(e.target.value)}
                    className="w-full bg-white/5 border border-white/[0.08] rounded-lg px-3 py-2 text-sm text-white focus:ring-2 focus:ring-white/20"
                    disabled={campaignsLoading}
                  >
                    <option value="">Select campaign…</option>
                    {adminCampaigns.map((c) => (
                      <option key={c.campaign_id} value={c.campaign_id}>
                        {c.brand} – {c.title} ({c.platform})
                        {c.compensation != null
                          ? ` · ${formatCurrency(c.compensation)}`
                          : ""}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">
                    Add creators
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2 mb-2">
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyDown={(e) =>
                        e.key === "Enter" &&
                        (e.preventDefault(), fetchSearchCreators())
                      }
                      placeholder="Search by name, email, or handle…"
                      className="min-w-0 flex-1 bg-white/5 border border-white/[0.08] rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:ring-2 focus:ring-white/20"
                    />
                    <button
                      type="button"
                      onClick={fetchSearchCreators}
                      disabled={searchLoading || searchQuery.trim().length < 2}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-white/10 border border-white/[0.08] text-sm font-medium text-white hover:bg-white/15 disabled:opacity-40 sm:flex-shrink-0"
                    >
                      <Search className="w-4 h-4" />
                      Search
                    </button>
                  </div>
                  {searchLoading && (
                    <p className="text-xs text-slate-500 mb-2">Searching…</p>
                  )}
                  {searchResults.length > 0 && (
                    <div className="mb-3 p-3 rounded-lg bg-white/[0.03] border border-white/[0.06] max-h-48 overflow-y-auto space-y-2">
                      {searchResults.map((r) => (
                        <div
                          key={r.user_id}
                          className="flex items-center justify-between gap-2 text-sm min-w-0"
                        >
                          <span className="text-slate-200 truncate min-w-0 flex items-center gap-2">
                            {r.display_name}
                            {r.tier && (
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-medium flex-shrink-0 ${
                                  r.tier === "elite"
                                    ? "bg-amber-500/20 text-amber-400"
                                    : r.tier === "pro"
                                      ? "bg-sky-500/20 text-sky-400"
                                      : r.tier === "building"
                                        ? "bg-emerald-500/20 text-emerald-400"
                                        : "bg-slate-500/20 text-slate-400"
                                }`}
                              >
                                {r.tier === "elite"
                                  ? "Elite"
                                  : r.tier === "pro"
                                    ? "Pro"
                                    : r.tier === "building"
                                      ? "Building"
                                      : "Rising"}
                              </span>
                            )}
                          </span>
                          <span className="text-slate-500 text-xs truncate min-w-0 shrink">
                            {r.email}
                          </span>
                          <button
                            type="button"
                            onClick={() => addCreatorFromSearch(r)}
                            className="px-2 py-1 rounded border border-white/20 text-xs font-medium text-white hover:bg-white/10 flex-shrink-0"
                          >
                            Add
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="mb-2">
                    <label className="block text-xs text-slate-500 mb-1">
                      Or paste emails (one per line or comma-separated):
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Paste emails, one per line or comma-separated"
                      onPaste={(e) => {
                        const text = e.clipboardData?.getData("text");
                        if (text) addFromCsv(text);
                      }}
                      className="w-full max-w-md bg-white/5 border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:ring-2 focus:ring-white/20 resize-y min-h-[4rem]"
                    />
                  </div>
                  {csvError && (
                    <p className="text-xs text-amber-400 mb-2">{csvError}</p>
                  )}
                </div>
                <div>
                  <h4 className="text-sm font-medium text-slate-300 mb-2">
                    Selected ({selectedCreators.length})
                  </h4>
                  {selectedCreators.length === 0 ? (
                    <p className="text-sm text-slate-500 italic">
                      No creators selected.
                    </p>
                  ) : (
                    <ul className="flex flex-wrap gap-2">
                      {selectedCreators.map((c) => (
                        <li
                          key={c.email}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-white/10 border border-white/[0.08] text-sm"
                        >
                          <span className="text-slate-200">
                            {c.display_name || c.email}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeCreator(c.email)}
                            className="p-0.5 rounded hover:bg-white/20"
                            aria-label="Remove"
                          >
                            <X className="w-3.5 h-3.5 text-slate-400" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-end gap-3 sm:gap-4">
                  <div className="w-full sm:w-auto">
                    <label className="block text-sm font-medium text-slate-300 mb-1">
                      Offer rate (NGN)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={offerRate}
                      onChange={(e) => setOfferRate(e.target.value)}
                      placeholder="0"
                      className="w-full sm:w-36 bg-white/5 border border-white/[0.08] rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500"
                    />
                  </div>
                  <div className="w-full sm:w-auto">
                    <label className="block text-sm font-medium text-slate-300 mb-1">
                      Deadline (optional)
                    </label>
                    <input
                      type="date"
                      value={offerDeadline}
                      onChange={(e) => setOfferDeadline(e.target.value)}
                      className="w-full sm:w-auto bg-white/5 border border-white/[0.08] rounded-lg px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleSendOfferBulk}
                    disabled={
                      sendingOffer ||
                      selectedCreators.length === 0 ||
                      !offerCampaignId ||
                      !offerRate.trim()
                    }
                    className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white font-medium text-sm hover:bg-emerald-500 disabled:opacity-40"
                  >
                    {sendingOffer
                      ? "Sending…"
                      : `Send offers (${selectedCreators.length})`}
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-2 bg-white/[0.02] border border-white/[0.06] rounded-xl p-5">
              <h3 className="text-sm font-medium mb-4">Recent Signups</h3>
              <div className="space-y-1">
                {loading ? (
                  <p className="text-slate-500 italic text-sm">
                    Loading activity...
                  </p>
                ) : recentUsers.length === 0 ? (
                  <p className="text-slate-500 text-sm">
                    No recent signups yet.
                  </p>
                ) : (
                  recentUsers.slice(0, 8).map((user, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between py-2.5 border-b border-white/[0.04] last:border-0"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-7 h-7 rounded-full bg-white/5 flex items-center justify-center text-[10px] font-bold flex-shrink-0">
                          {user.full_name?.[0] || "U"}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">
                            {user.full_name || "New User"}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {user.email}
                          </p>
                        </div>
                      </div>
                      <span className="text-[10px] text-slate-500 flex-shrink-0 ml-2">
                        {new Date(user.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* User Controls — full width */}
          <section className="bg-white/[0.03] border border-white/[0.06] rounded-2xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5">
              <div>
                <h3 className="text-lg font-semibold text-white">
                  User controls
                </h3>
                <p className="text-sm text-slate-400 mt-0.5">
                  Ban, delete, or force logout for registered accounts.{" "}
                  <button
                    type="button"
                    onClick={() => navigate("/admin/users")}
                    className="text-blue-400 hover:text-blue-300 font-medium underline underline-offset-2"
                  >
                    View all users
                  </button>
                </p>
              </div>
              <button
                type="button"
                onClick={fetchAdminUsers}
                disabled={usersLoading}
                className="self-start sm:self-center text-xs font-medium text-slate-400 border border-white/[0.1] px-4 py-2 rounded-lg hover:bg-white/[0.06] hover:border-white/[0.15] disabled:opacity-40 min-h-[40px] flex items-center gap-2 transition-colors"
              >
                {usersLoading ? "Refreshing…" : "Refresh"}
              </button>
            </div>

            {/* User cards - 2 cols mobile, 3 cols desktop */}
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
              {usersLoading ? (
                <p className="col-span-full text-center text-slate-500 italic py-8">
                  Loading users…
                </p>
              ) : adminUsers.length === 0 ? (
                <p className="col-span-full text-center text-slate-500 italic py-8">
                  No users found.
                </p>
              ) : (
                paginatedAdminUsers.map((user) => (
                  <div
                    key={user.user_id}
                    className="group bg-white/[0.04] border border-white/[0.08] rounded-2xl overflow-hidden hover:border-white/[0.12] hover:bg-white/[0.06] transition-all duration-200"
                  >
                    {/* Card body */}
                    <div className="p-4">
                      <div className="flex items-start gap-3">
                        <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-500/30 via-indigo-500/20 to-purple-500/30 border border-white/[0.1] flex items-center justify-center flex-shrink-0 shadow-inner">
                          <span className="text-sm font-bold text-white/90">
                            {(user.full_name ||
                              user.brand_name ||
                              "C")[0].toUpperCase()}
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-white truncate">
                            {user.full_name || user.brand_name || "Creator"}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium uppercase tracking-wide border ${typeBadge(
                                user.account_type ?? null,
                              )}`}
                            >
                              {user.account_type ?? "creator"}
                            </span>
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium uppercase tracking-wide border ${statusBadge(
                                user.status ?? null,
                              )}`}
                            >
                              {user.status ?? "active"}
                            </span>
                          </div>
                          <p
                            className="text-xs text-slate-500 truncate mt-1.5"
                            title={user.email ?? undefined}
                          >
                            {user.email ?? "—"}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 mt-3 pt-3 border-t border-white/[0.06] text-[11px] text-slate-500">
                        <span title="Session version">
                          Sess. {user.force_logout_version ?? 0}
                        </span>
                        <span className="text-white/20">·</span>
                        <span>
                          Joined{" "}
                          {user.created_at
                            ? new Date(user.created_at).toLocaleDateString(
                                undefined,
                                {
                                  day: "2-digit",
                                  month: "short",
                                  year: "2-digit",
                                },
                              )
                            : "—"}
                        </span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex border-t border-white/[0.06] bg-black/[0.2]">
                      <button
                        type="button"
                        onClick={() => handleToggleBan(user)}
                        disabled={userActionLoading === user.user_id}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2.5 text-[11px] font-medium text-slate-400 hover:text-amber-400 hover:bg-white/[0.04] transition-colors disabled:opacity-40"
                        title={
                          user.status === "banned" ? "Unban user" : "Ban user"
                        }
                      >
                        <ShieldBan className="w-3.5 h-3.5" />
                        {user.status === "banned" ? "Unban" : "Ban"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleForceLogout(user.user_id)}
                        disabled={userActionLoading === user.user_id}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2.5 text-[11px] font-medium text-slate-400 hover:text-blue-400 hover:bg-white/[0.04] transition-colors disabled:opacity-40"
                        title="Force logout"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        Log out
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteUser(user)}
                        disabled={userActionLoading === user.user_id}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2.5 text-[11px] font-medium text-slate-400 hover:text-red-400 hover:bg-red-500/[0.08] transition-colors disabled:opacity-40"
                        title="Delete user"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {!usersLoading &&
              adminUsers.length > 0 &&
              userListTotalPages > 1 && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-5 mt-2 border-t border-white/[0.06]">
                  <p className="text-sm text-slate-400">
                    Page {userListCurrentPage + 1} of {userListTotalPages}
                    <span className="ml-2 text-slate-500">
                      ({adminUsers.length} user
                      {adminUsers.length !== 1 ? "s" : ""})
                    </span>
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setUserListPage((p) => Math.max(0, p - 1))}
                      disabled={userListCurrentPage === 0}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm font-medium text-slate-300 hover:bg-white/10 disabled:opacity-40 disabled:pointer-events-none transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      Previous
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setUserListPage((p) =>
                          Math.min(userListTotalPages - 1, p + 1),
                        )
                      }
                      disabled={userListCurrentPage >= userListTotalPages - 1}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm font-medium text-slate-300 hover:bg-white/10 disabled:opacity-40 disabled:pointer-events-none transition-colors"
                    >
                      Next
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
          </section>
        </div>
      )}

      {activeTab === "contest-review" && (
        <div
          role="tabpanel"
          id="panel-contest-review"
          aria-labelledby="tab-contest-review"
        >
          <ContestReviewPanel />
        </div>
      )}

      {activeTab === "sm-panel-review" && (
        <div
          role="tabpanel"
          id="panel-sm-panel-review"
          aria-labelledby="tab-sm-panel-review"
        >
          <SMPanelReviewPanel />
        </div>
      )}

      {activeTab === "requests" && (
        <div role="tabpanel" id="panel-requests" aria-labelledby="tab-requests">
          <AdminRequestsPanel />
        </div>
      )}
    </div>
  );
};
