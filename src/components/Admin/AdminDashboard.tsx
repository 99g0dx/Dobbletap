import React, { useState, useMemo, useCallback } from "react";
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
  Loader2,
} from "lucide-react";
import { motion } from "motion/react";
import { formatCurrency } from "../../utils/currency";
import { toast } from "sonner";
import { ContestReviewPanel } from "./ContestReviewPanel";
import { SMPanelReviewPanel } from "./SMPanelReviewPanel";
import { AdminRequestsPanel } from "./AdminRequestsPanel";
import {
  StatCardSkeleton,
  MetricCardSkeleton,
  UserCardSkeleton,
  RecentSignupsSkeleton,
} from "./AdminSkeletons";
import {
  useAdminStats,
  useAdminMetrics,
  useAdminUsers,
  useAdminCampaigns,
  adminFetch,
  type AdminUserRow,
  type AdminCampaignSummary,
} from "../../hooks/useAdminData";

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

// ── Badge helpers (stable — no re-creation) ──────────────────────────────────

const TYPE_BADGE_STYLES: Record<string, string> = {
  creator: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  agency: "bg-purple-500/10 text-purple-400 border-purple-500/20",
  brand: "bg-amber-500/10 text-amber-400 border-amber-500/20",
};
const typeBadge = (type: string | null) =>
  TYPE_BADGE_STYLES[type || "creator"] || TYPE_BADGE_STYLES.creator;

const STATUS_BADGE_STYLES: Record<string, string> = {
  active: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30",
  banned: "bg-red-500/10 text-red-300 border-red-500/30",
};
const statusBadge = (status: string | null) =>
  STATUS_BADGE_STYLES[status ?? "active"] || "bg-white/5 text-slate-400 border-white/10";

const TIER_STYLES: Record<string, string> = {
  elite: "bg-amber-500/20 text-amber-400",
  pro: "bg-sky-500/20 text-sky-400",
  building: "bg-emerald-500/20 text-emerald-400",
};
const TIER_LABELS: Record<string, string> = {
  elite: "Elite",
  pro: "Pro",
  building: "Building",
};

const TABS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "contest-review", label: "Contest Review", icon: Trophy },
  { id: "sm-panel-review", label: "SM Panel Review", icon: CheckSquare },
  { id: "requests", label: "Creator Requests", icon: Inbox },
] as const;

const TAB_SUBTITLES: Record<string, { title: string; subtitle: string }> = {
  overview: {
    title: "Platform Overview",
    subtitle: "Welcome back, Admin. Here's what's happening today.",
  },
  "contest-review": {
    title: "Contest Review",
    subtitle: "Review and verify contest entries",
  },
  "sm-panel-review": {
    title: "SM Panel Review",
    subtitle: "Review and verify SM panel task submissions",
  },
  requests: {
    title: "Creator Requests",
    subtitle: "Review brand requests sent to creators",
  },
};

// ── Animation variants ───────────────────────────────────────────────────────

const fadeUp = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.25 },
};

// ── Sub-components ───────────────────────────────────────────────────────────

const SendCampaignForm = React.memo(function SendCampaignForm({
  campaigns,
  campaignsLoading,
}: {
  campaigns: AdminCampaignSummary[];
  campaignsLoading: boolean;
}) {
  const [offerCampaignId, setOfferCampaignId] = useState("");
  const [offerRate, setOfferRate] = useState("");
  const [offerDeadline, setOfferDeadline] = useState("");
  const [sendingOffer, setSendingOffer] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<AdminCreatorSearchResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [selectedCreators, setSelectedCreators] = useState<SelectedCreator[]>([]);
  const [csvError, setCsvError] = useState("");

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
      const result = await adminFetch<{ creators: AdminCreatorSearchResult[] }>(
        `/admin/creators/search?${params.toString()}`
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
        : [...prev, { email: r.email, display_name: r.display_name }]
    );
  };

  const removeCreator = (email: string) => {
    setSelectedCreators((prev) => prev.filter((c) => c.email !== email));
  };

  const addFromCsv = (text: string) => {
    setCsvError("");
    const lines = text.split(/[\r\n]+/).map((s) => s.trim()).filter(Boolean);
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
      const result = await adminFetch<{ sent?: number; skipped?: number }>(
        "/admin/send-offer-bulk",
        {
          method: "POST",
          body: JSON.stringify({
            campaignId,
            creators: selectedCreators.map((c) => ({ email: c.email })),
            rate,
            deadline: offerDeadline.trim() || undefined,
          }),
        }
      );
      const sent = result.sent ?? 0;
      const skipped = result.skipped ?? 0;
      toast.success(`Offers sent: ${sent}${skipped ? `, skipped: ${skipped}` : ""}`);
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

  return (
    <motion.div {...fadeUp} className="lg:col-span-3 bg-white/[0.02] border border-white/[0.06] rounded-xl p-5">
      <h3 className="text-sm font-semibold text-white mb-1">Send Campaign Offer</h3>
      <p className="text-xs text-white/40 mb-5">
        Select a campaign, add creators, set offer rate, then send.
      </p>
      <div className="space-y-4">
        {/* Campaign select */}
        <div>
          <label className="block text-xs uppercase tracking-wide text-white/40 font-medium mb-1.5">
            Campaign
          </label>
          <select
            value={offerCampaignId}
            onChange={(e) => setOfferCampaignId(e.target.value)}
            className="w-full min-w-0 bg-white/5 border border-white/[0.08] rounded-lg px-3 py-2.5 text-sm text-white focus:ring-2 focus:ring-white/20 focus:border-white/20 transition-all truncate"
            disabled={campaignsLoading}
          >
            <option value="">Select campaign…</option>
            {campaigns.map((c) => (
              <option key={c.campaign_id} value={c.campaign_id}>
                {c.brand} – {c.title} ({c.platform})
                {c.compensation != null ? ` · ${formatCurrency(c.compensation)}` : ""}
              </option>
            ))}
          </select>
        </div>

        {/* Creator search */}
        <div>
          <label className="block text-xs uppercase tracking-wide text-white/40 font-medium mb-1.5">
            Add creators
          </label>
          <div className="flex flex-col sm:flex-row gap-2 mb-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) =>
                e.key === "Enter" && (e.preventDefault(), fetchSearchCreators())
              }
              placeholder="Search by name, email, or handle…"
              className="min-w-0 flex-1 bg-white/5 border border-white/[0.08] rounded-lg px-3 py-2.5 text-sm text-white placeholder-white/25 focus:ring-2 focus:ring-white/20 transition-all"
            />
            <button
              type="button"
              onClick={fetchSearchCreators}
              disabled={searchLoading || searchQuery.trim().length < 2}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg bg-white/10 border border-white/[0.08] text-sm font-medium text-white hover:bg-white/15 disabled:opacity-40 flex-shrink-0 transition-colors whitespace-nowrap"
            >
              {searchLoading ? (
                <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" />
              ) : (
                <Search className="w-4 h-4 flex-shrink-0" />
              )}
              <span className="truncate">Search Creators</span>
            </button>
          </div>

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
                          TIER_STYLES[r.tier] || "bg-slate-500/20 text-slate-400"
                        }`}
                      >
                        {TIER_LABELS[r.tier] || "Rising"}
                      </span>
                    )}
                  </span>
                  <span className="text-white/30 text-xs truncate min-w-0 shrink">
                    {r.email}
                  </span>
                  <button
                    type="button"
                    onClick={() => addCreatorFromSearch(r)}
                    className="px-2.5 py-1 rounded-md border border-white/20 text-xs font-medium text-white hover:bg-white/10 flex-shrink-0 transition-colors"
                  >
                    Add
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="mb-2">
            <label className="block text-xs text-white/30 mb-1">
              Or paste emails (one per line or comma-separated):
            </label>
            <textarea
              rows={3}
              placeholder="Paste emails, one per line or comma-separated"
              onPaste={(e) => {
                const text = e.clipboardData?.getData("text");
                if (text) addFromCsv(text);
              }}
              className="w-full max-w-md bg-white/5 border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-white placeholder-white/20 focus:ring-2 focus:ring-white/20 resize-y min-h-[4rem] transition-all"
            />
          </div>
          {csvError && <p className="text-xs text-amber-400 mb-2">{csvError}</p>}
        </div>

        {/* Selected creators */}
        <div>
          <h4 className="text-xs uppercase tracking-wide text-white/40 font-medium mb-2">
            Selected ({selectedCreators.length})
          </h4>
          {selectedCreators.length === 0 ? (
            <p className="text-sm text-white/25 italic">No creators selected.</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {selectedCreators.map((c) => (
                <li
                  key={c.email}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-white/10 border border-white/[0.08] text-sm max-w-full"
                >
                  <span className="text-slate-200 truncate min-w-0">{c.display_name || c.email}</span>
                  <button
                    type="button"
                    onClick={() => removeCreator(c.email)}
                    className="p-0.5 rounded hover:bg-white/20 transition-colors"
                    aria-label="Remove"
                  >
                    <X className="w-3.5 h-3.5 text-slate-400" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Rate + deadline + send */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-end gap-3 sm:gap-4 pt-2 border-t border-white/[0.06]">
          <div className="w-full sm:w-auto">
            <label className="block text-xs uppercase tracking-wide text-white/40 font-medium mb-1.5">
              Offer rate (NGN)
            </label>
            <input
              type="number"
              min={0}
              value={offerRate}
              onChange={(e) => setOfferRate(e.target.value)}
              placeholder="0"
              className="w-full sm:w-36 bg-white/5 border border-white/[0.08] rounded-lg px-3 py-2.5 text-sm text-white placeholder-white/20 transition-all"
            />
          </div>
          <div className="w-full sm:w-auto">
            <label className="block text-xs uppercase tracking-wide text-white/40 font-medium mb-1.5">
              Deadline (optional)
            </label>
            <input
              type="date"
              value={offerDeadline}
              onChange={(e) => setOfferDeadline(e.target.value)}
              className="w-full sm:w-auto bg-white/5 border border-white/[0.08] rounded-lg px-3 py-2.5 text-sm text-white transition-all"
            />
          </div>
          <button
            type="button"
            onClick={handleSendOfferBulk}
            disabled={sendingOffer || selectedCreators.length === 0 || !offerCampaignId || !offerRate.trim()}
            className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 text-white font-medium text-sm hover:bg-emerald-500 disabled:opacity-40 transition-colors text-center"
          >
            {sendingOffer ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" />
                <span>Sending Offers…</span>
              </>
            ) : (
              <span className="truncate">Send Offers ({selectedCreators.length})</span>
            )}
          </button>
        </div>
      </div>
    </motion.div>
  );
});

// ── Main Component ───────────────────────────────────────────────────────────

export const AdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<
    "overview" | "contest-review" | "sm-panel-review" | "requests"
  >("overview");
  const [userListPage, setUserListPage] = useState(0);
  const [userActionLoading, setUserActionLoading] = useState<string | null>(null);

  // ── React Query hooks ──────────────────────────────────────────────────
  const { data: stats, isLoading: statsLoading, refetch: refetchStats } = useAdminStats();
  const { data: metrics, refetch: refetchMetrics } = useAdminMetrics();
  const { data: rawAdminUsers, isLoading: usersLoading, refetch: refetchUsers } = useAdminUsers();
  const adminUsers = rawAdminUsers ?? [];
  const { data: rawAdminCampaigns, isLoading: campaignsLoading, refetch: refetchCampaigns } = useAdminCampaigns();
  const adminCampaigns = rawAdminCampaigns ?? [];

  const [isRefreshing, setIsRefreshing] = useState(false);
  const handleRefresh = useCallback(async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      await Promise.all([
        refetchStats(),
        refetchMetrics(),
        refetchUsers(),
        refetchCampaigns(),
      ]);
      toast.success("Data refreshed");
    } catch (err) {
      console.error("Refresh failed:", err);
      toast.error("Failed to refresh data");
    } finally {
      setIsRefreshing(false);
    }
  }, [refetchStats, refetchMetrics, refetchUsers, refetchCampaigns]);

  const USERS_PER_PAGE = 10;
  const userListTotalPages = Math.max(1, Math.ceil(adminUsers.length / USERS_PER_PAGE));
  const userListCurrentPage = Math.min(userListPage, userListTotalPages - 1);
  const paginatedAdminUsers = useMemo(
    () =>
      adminUsers.slice(
        userListCurrentPage * USERS_PER_PAGE,
        (userListCurrentPage + 1) * USERS_PER_PAGE
      ),
    [adminUsers, userListCurrentPage]
  );

  // ── Memoized card data ─────────────────────────────────────────────────
  const coreCards = useMemo(
    () => [
      { label: "Total Users", value: stats?.totalUsers ?? 0, icon: Users, color: "text-blue-400" },
      { label: "New Today", value: `+${stats?.newUsersToday ?? 0}`, icon: UserPlus, color: "text-emerald-400" },
      { label: "Active Campaigns", value: stats?.activeCampaigns ?? 0, icon: TrendingUp, color: "text-purple-400" },
      { label: "Total Volume", value: `₦${(stats?.totalVolume ?? 0).toLocaleString()}`, icon: DollarSign, color: "text-amber-400" },
    ],
    [stats]
  );

  const metricsCards = useMemo(
    () =>
      metrics
        ? [
            { label: "Creators", value: metrics.totalCreators, icon: UserPlus, color: "text-emerald-400" },
            { label: "Total Views", value: metrics.totalViews.toLocaleString(), icon: Eye, color: "text-cyan-400" },
            { label: "Avg Engagement", value: `${metrics.avgEngagement}%`, icon: Percent, color: "text-violet-400" },
            { label: "Spent", value: formatCurrency(metrics.totalSpentOnCampaigns), icon: Wallet, color: "text-amber-400" },
            { label: "Withdrawals", value: formatCurrency(metrics.totalWithdrawals), icon: Banknote, color: "text-rose-400" },
          ]
        : [],
    [metrics]
  );

  // ── User actions ───────────────────────────────────────────────────────
  const runAdminUserAction = useCallback(
    async (path: string, method: RequestInit["method"]) => {
      await adminFetch(`/admin/users/${path}`, { method });
    },
    []
  );

  const handleToggleBan = useCallback(
    async (user: AdminUserRow) => {
      if (!user.user_id) return;
      setUserActionLoading(user.user_id);
      try {
        const action = user.status === "banned" ? "unban" : "ban";
        await runAdminUserAction(`${user.user_id}/${action}`, "POST");
        toast.success(
          `${user.email ?? user.full_name ?? "User"} ${action === "ban" ? "banned" : "reinstated"}`
        );
        refetchUsers();
      } catch (err) {
        console.error("Ban toggle failed:", err);
        toast.error("Could not change ban state");
      } finally {
        setUserActionLoading(null);
      }
    },
    [runAdminUserAction, refetchUsers]
  );

  const handleForceLogout = useCallback(
    async (userId: string) => {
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
    },
    [runAdminUserAction]
  );

  const handleDeleteUser = useCallback(
    async (user: AdminUserRow) => {
      if (!user.user_id) return;
      if (!window.confirm("Delete this account? This cannot be undone.")) return;
      setUserActionLoading(user.user_id);
      try {
        await runAdminUserAction(user.user_id, "DELETE");
        toast.success("User deleted");
        refetchUsers();
      } catch (err) {
        console.error("Delete user failed:", err);
        toast.error("Failed to delete user");
      } finally {
        setUserActionLoading(null);
      }
    },
    [runAdminUserAction, refetchUsers]
  );

  // ── Page heading ───────────────────────────────────────────────────────
  const { title, subtitle } = TAB_SUBTITLES[activeTab];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight truncate">{title}</h1>
          <p className="text-sm text-white/40 mt-1 break-words">{subtitle}</p>
        </div>
        {activeTab === "overview" && (
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/40 border border-white/[0.08] px-4 py-2.5 rounded-lg hover:border-white/20 hover:text-white/60 disabled:opacity-40 flex-shrink-0 min-h-[44px] transition-all"
          >
            {isRefreshing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            {isRefreshing ? "Refreshing…" : "Refresh"}
          </button>
        )}
      </div>

      {/* Tabs — same style as AdminCampaignsPage, responsive */}
      <div
        role="tablist"
        aria-label="Dashboard sections"
        className="flex items-end gap-4 sm:gap-6 border-b border-white/[0.06] overflow-x-auto no-scrollbar pb-px min-h-[44px]"
      >
        {TABS.map((tab) => {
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
                flex items-center justify-center gap-2 px-1 py-3 pb-2.5 text-sm font-medium transition-colors whitespace-nowrap border-b-2 -mb-px flex-shrink-0 min-h-[44px] touch-manipulation
                outline-none focus-visible:outline-none focus-visible:border-b-white
                ${isActive ? "text-[rgb(245,245,245)] border-white shadow-[0_4px_12px_rgba(0,0,0,0.15)]" : "text-white/40 border-transparent hover:text-white/60"}
              `}
            >
              <Icon className="w-4 h-4 flex-shrink-0" aria-hidden />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Overview Tab */}
      {activeTab === "overview" && (
        <div role="tabpanel" id="panel-overview" aria-labelledby="tab-overview" className="contents">
          {/* Core stats */}
          <section className="space-y-4">
            {statsLoading ? (
              <StatCardSkeleton count={4} />
            ) : (
              <motion.div {...fadeUp} className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {coreCards.map((card, i) => (
                  <div
                    key={i}
                    className="bg-white/[0.02] border border-white/[0.06] rounded-xl p-4 sm:p-5 hover:bg-white/[0.04] transition-colors min-w-0"
                  >
                    <div className="flex items-center gap-2 mb-2 min-w-0">
                      <card.icon className={`w-4 h-4 flex-shrink-0 ${card.color}`} />
                      <p className="text-xs uppercase tracking-wide text-white/40 font-medium truncate">
                        {card.label}
                      </p>
                    </div>
                    <p className="text-xl sm:text-2xl font-semibold truncate tabular-nums">{card.value}</p>
                  </div>
                ))}
              </motion.div>
            )}

            {metricsCards.length > 0 && (
              <motion.div {...fadeUp} transition={{ ...fadeUp.transition, delay: 0.05 }}>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  {metricsCards.map((card, i) => (
                    <div
                      key={i}
                      className="bg-white/[0.02] border border-white/[0.06] rounded-xl p-4 hover:bg-white/[0.04] transition-colors min-w-0"
                    >
                      <div className="flex items-center gap-2 mb-1.5 min-w-0">
                        <card.icon className={`w-3.5 h-3.5 flex-shrink-0 ${card.color}`} />
                        <p className="text-xs text-white/40 font-medium truncate">{card.label}</p>
                      </div>
                      <p className="text-base sm:text-lg font-semibold truncate tabular-nums">{card.value}</p>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-white/30 mt-2">
                  <button
                    type="button"
                    onClick={() => navigate("/admin/analytics")}
                    className="text-blue-400 hover:text-blue-300 underline underline-offset-2 transition-colors"
                  >
                    View full analytics
                  </button>
                </p>
              </motion.div>
            )}
          </section>

          {/* Send campaign + Recent signups */}
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
            <SendCampaignForm campaigns={adminCampaigns} campaignsLoading={campaignsLoading} />

            <motion.div
              {...fadeUp}
              transition={{ ...fadeUp.transition, delay: 0.1 }}
              className="lg:col-span-2 bg-white/[0.02] border border-white/[0.06] rounded-xl p-5"
            >
              <h3 className="text-sm font-semibold text-white mb-4">Recent Signups</h3>
              {statsLoading ? (
                <RecentSignupsSkeleton count={5} />
              ) : !stats?.recentUsers?.length ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <Users className="w-8 h-8 text-white/10 mb-2" />
                  <p className="text-sm text-white/30">No recent signups yet.</p>
                </div>
              ) : (
                <div className="space-y-1">
                  {stats.recentUsers.slice(0, 8).map((user, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between py-2.5 border-b border-white/[0.04] last:border-0"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-7 h-7 rounded-full bg-white/5 flex items-center justify-center text-[10px] font-bold flex-shrink-0">
                          {user.full_name?.[0] || "U"}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{user.full_name || "New User"}</p>
                          <p className="text-[11px] text-white/30 truncate">{user.email}</p>
                        </div>
                      </div>
                      <span className="text-[10px] text-white/30 flex-shrink-0 ml-2">
                        {new Date(user.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          </div>

          {/* User Controls */}
          <motion.section
            {...fadeUp}
            transition={{ ...fadeUp.transition, delay: 0.15 }}
            className="bg-white/[0.03] border border-white/[0.06] rounded-2xl p-6"
          >
            <div className="mb-6">
              <h3 className="text-lg font-semibold text-white">User Controls</h3>
              <p className="text-sm text-white/40 mt-0.5">
                Ban, delete, or force logout for registered accounts.{" "}
                <button
                  type="button"
                  onClick={() => navigate("/admin/users")}
                  className="text-blue-400 hover:text-blue-300 font-medium underline underline-offset-2 transition-colors"
                >
                  View all users
                </button>
              </p>
            </div>

            {usersLoading ? (
              <UserCardSkeleton count={6} />
            ) : adminUsers.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Users className="w-10 h-10 text-white/10 mb-3" />
                <p className="text-sm text-white/30">No users found.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {paginatedAdminUsers.map((user) => (
                  <div
                    key={user.user_id}
                    className="group bg-white/[0.04] border border-white/[0.08] rounded-2xl overflow-hidden hover:border-white/[0.12] hover:bg-white/[0.06] transition-all duration-200"
                  >
                    <div className="p-4">
                      <div className="flex items-start gap-3">
                        <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-500/30 via-indigo-500/20 to-purple-500/30 border border-white/[0.1] flex items-center justify-center flex-shrink-0 shadow-inner">
                          <span className="text-sm font-bold text-white/90">
                            {(user.full_name || user.brand_name || "C")[0].toUpperCase()}
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-white truncate">
                            {user.full_name || user.brand_name || "Creator"}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium uppercase tracking-wide border ${typeBadge(user.account_type ?? null)}`}
                            >
                              {user.account_type ?? "creator"}
                            </span>
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium uppercase tracking-wide border ${statusBadge(user.status ?? null)}`}
                            >
                              {user.status ?? "active"}
                            </span>
                          </div>
                          <p className="text-xs text-white/30 truncate mt-1.5" title={user.email ?? undefined}>
                            {user.email ?? "—"}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 mt-3 pt-3 border-t border-white/[0.06] text-[11px] text-white/30">
                        <span title="Session version">Sess. {user.force_logout_version ?? 0}</span>
                        <span className="text-white/10">·</span>
                        <span>
                          Joined{" "}
                          {user.created_at
                            ? new Date(user.created_at).toLocaleDateString(undefined, {
                                day: "2-digit",
                                month: "short",
                                year: "2-digit",
                              })
                            : "—"}
                        </span>
                      </div>
                    </div>

                    <div className="flex border-t border-white/[0.06] bg-black/[0.2] min-w-0">
                      <button
                        type="button"
                        onClick={() => handleToggleBan(user)}
                        disabled={userActionLoading === user.user_id}
                        className="flex-1 min-w-0 flex items-center justify-center gap-1 py-2.5 px-1 text-[11px] font-medium text-white/40 hover:text-amber-400 hover:bg-white/[0.04] transition-colors disabled:opacity-40 truncate"
                        title={user.status === "banned" ? "Unban user" : "Ban user"}
                      >
                        <ShieldBan className="w-3.5 h-3.5 flex-shrink-0" />
                        <span className="truncate">{user.status === "banned" ? "Unban" : "Ban"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleForceLogout(user.user_id)}
                        disabled={userActionLoading === user.user_id}
                        className="flex-1 min-w-0 flex items-center justify-center gap-1 py-2.5 px-1 text-[11px] font-medium text-white/40 hover:text-blue-400 hover:bg-white/[0.04] transition-colors disabled:opacity-40 truncate"
                        title="Force logout"
                      >
                        <LogOut className="w-3.5 h-3.5 flex-shrink-0" />
                        <span className="truncate max-sm:sr-only">Force Logout</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteUser(user)}
                        disabled={userActionLoading === user.user_id}
                        className="flex-1 min-w-0 flex items-center justify-center gap-1 py-2.5 px-1 text-[11px] font-medium text-white/40 hover:text-red-400 hover:bg-red-500/[0.08] transition-colors disabled:opacity-40 truncate"
                        title="Delete user"
                      >
                        <Trash2 className="w-3.5 h-3.5 flex-shrink-0" />
                        <span className="truncate">Delete</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {!usersLoading && adminUsers.length > 0 && userListTotalPages > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-5 mt-4 border-t border-white/[0.06]">
                <p className="text-sm text-white/40 min-w-0 truncate">
                  Page {userListCurrentPage + 1} of {userListTotalPages}
                  <span className="ml-2 text-white/25">
                    ({adminUsers.length} user{adminUsers.length !== 1 ? "s" : ""})
                  </span>
                </p>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => setUserListPage((p) => Math.max(0, p - 1))}
                    disabled={userListCurrentPage === 0}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 min-h-[44px] rounded-lg bg-white/5 border border-white/10 text-sm font-medium text-slate-300 hover:bg-white/10 disabled:opacity-40 disabled:pointer-events-none transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4 flex-shrink-0" />
                    Previous
                  </button>
                  <button
                    type="button"
                    onClick={() => setUserListPage((p) => Math.min(userListTotalPages - 1, p + 1))}
                    disabled={userListCurrentPage >= userListTotalPages - 1}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 min-h-[44px] rounded-lg bg-white/5 border border-white/10 text-sm font-medium text-slate-300 hover:bg-white/10 disabled:opacity-40 disabled:pointer-events-none transition-colors"
                  >
                    Next
                    <ChevronRight className="w-4 h-4 flex-shrink-0" />
                  </button>
                </div>
              </div>
            )}
          </motion.section>
        </div>
      )}

      {activeTab === "contest-review" && (
        <div role="tabpanel" id="panel-contest-review" aria-labelledby="tab-contest-review">
          <ContestReviewPanel />
        </div>
      )}

      {activeTab === "sm-panel-review" && (
        <div role="tabpanel" id="panel-sm-panel-review" aria-labelledby="tab-sm-panel-review">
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
