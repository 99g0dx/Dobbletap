import React, { useEffect, useState, useCallback } from "react";
import {
  Users,
  TrendingUp,
  DollarSign,
  UserPlus,
  Search,
  X,
  BarChart3,
  Eye,
  Percent,
  Wallet,
  Banknote,
} from "lucide-react";
import { supabase } from "../../utils/supabase/client";
import { formatCurrency } from "../../utils/currency";
import { toast } from "sonner";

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
  const [loading, setLoading] = useState(true);
  const [adminUsers, setAdminUsers] = useState<AdminUserRow[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [adminCampaigns, setAdminCampaigns] = useState<AdminCampaignSummary[]>(
    []
  );
  const [campaignsLoading, setCampaignsLoading] = useState(false);
  const [offerCampaignId, setOfferCampaignId] = useState("");
  const [offerRate, setOfferRate] = useState("");
  const [offerDeadline, setOfferDeadline] = useState("");
  const [sendingOffer, setSendingOffer] = useState(false);
  const [userActionLoading, setUserActionLoading] = useState<string | null>(
    null
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<
    AdminCreatorSearchResult[]
  >([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [selectedCreators, setSelectedCreators] = useState<SelectedCreator[]>(
    []
  );
  const [csvError, setCsvError] = useState("");

  useEffect(() => {
    const fetchStats = async () => {
      setLoading(true);
      try {
        // Total users
        const { count: usersCount } = await supabase
          .from("profiles")
          .select("*", { count: "exact", head: true });

        // Today's signups
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const { count: todayCount } = await supabase
          .from("profiles")
          .select("*", { count: "exact", head: true })
          .gte("created_at", today.toISOString());

        // Active campaigns (status = active or pending)
        const { count: campaignCount } = await supabase
          .from("campaigns")
          .select("*", { count: "exact", head: true })
          .in("status", ["active", "pending"]);

        // Total platform volume from wallet_ledger
        const { data: ledgerData } = await supabase
          .from("wallet_ledger")
          .select("amount");
        const totalVolume = (ledgerData || []).reduce(
          (sum: number, row: any) => sum + Math.abs(Number(row.amount) || 0),
          0
        );

        // Recent signups
        const { data: recent } = await supabase
          .from("profiles")
          .select("full_name, email, account_type, created_at")
          .order("created_at", { ascending: false })
          .limit(5);

        setStats({
          totalUsers: usersCount || 0,
          newUsersToday: todayCount || 0,
          activeCampaigns: campaignCount || 0,
          totalVolume,
        });
        setRecentUsers(recent || []);
        try {
          const session = await supabase.auth.getSession();
          if (session.data.session?.access_token) {
            const result = await fetch(`${ADMIN_FUNCTION_BASE}/admin/stats`, {
              headers: {
                Authorization: `Bearer ${session.data.session.access_token}`,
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
      } catch (error) {
        console.error("Error fetching admin stats:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  const adminFetch = async (path: string, options: RequestInit = {}) => {
    const {
      data: { session: currentSession },
    } = await supabase.auth.getSession();
    const token = currentSession?.access_token;
    if (!token) {
      throw new Error("Session expired");
    }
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
      const {
        data: { session: currentSession },
      } = await supabase.auth.getSession();
      const token = currentSession?.access_token;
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
        toast.error("You don't have admin access");
        setAdminUsers([]);
        return;
      }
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

  useEffect(() => {
    fetchAdminUsers();
  }, []);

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

  useEffect(() => {
    fetchAdminCampaigns();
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
        `Offers sent: ${sent}${skipped ? `, skipped: ${skipped}` : ""}`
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
    method: RequestInit["method"]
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
        }`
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

  const cards = [
    {
      label: "Total Users",
      value: stats.totalUsers,
      icon: Users,
      color: "text-blue-500",
      bg: "bg-blue-500/10",
    },
    {
      label: "New Users (Today)",
      value: `+${stats.newUsersToday}`,
      icon: UserPlus,
      color: "text-emerald-500",
      bg: "bg-emerald-500/10",
    },
    {
      label: "Active Campaigns",
      value: stats.activeCampaigns,
      icon: TrendingUp,
      color: "text-purple-500",
      bg: "bg-purple-500/10",
    },
    {
      label: "Total Volume",
      value: `₦${stats.totalVolume.toLocaleString()}`,
      icon: DollarSign,
      color: "text-amber-500",
      bg: "bg-amber-500/10",
    },
  ];

  const metricsCards = metrics
    ? [
        {
          label: "Total Accounts",
          value: metrics.totalAccounts,
          icon: Users,
          color: "text-slate-400",
          bg: "bg-white/5",
        },
        {
          label: "Total Campaigns",
          value: metrics.totalCampaigns,
          icon: BarChart3,
          color: "text-indigo-400",
          bg: "bg-indigo-500/10",
        },
        {
          label: "Total Creators",
          value: metrics.totalCreators,
          icon: UserPlus,
          color: "text-emerald-400",
          bg: "bg-emerald-500/10",
        },
        {
          label: "Total Views",
          value: metrics.totalViews.toLocaleString(),
          icon: Eye,
          color: "text-cyan-400",
          bg: "bg-cyan-500/10",
        },
        {
          label: "Avg Engagement",
          value: `${metrics.avgEngagement}%`,
          icon: Percent,
          color: "text-violet-400",
          bg: "bg-violet-500/10",
        },
        {
          label: "Spent on Campaigns",
          value: formatCurrency(metrics.totalSpentOnCampaigns),
          icon: Wallet,
          color: "text-amber-400",
          bg: "bg-amber-500/10",
        },
        {
          label: "Total Withdrawals",
          value: formatCurrency(metrics.totalWithdrawals),
          icon: Banknote,
          color: "text-rose-400",
          bg: "bg-rose-500/10",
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

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold mb-2">Platform Overview</h1>
        <p className="text-slate-400">
          Welcome back, Admin. Here's what's happening today.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {cards.map((card, i) => (
          <div
            key={i}
            className="bg-white/5 border border-white/10 rounded-2xl p-6 hover:bg-white/[0.07] transition-colors"
          >
            <div className="flex items-center gap-4">
              <div
                className={`w-12 h-12 rounded-xl ${card.bg} flex items-center justify-center`}
              >
                <card.icon className={`w-6 h-6 ${card.color}`} />
              </div>
              <div>
                <p className="text-sm text-slate-400 font-medium">
                  {card.label}
                </p>
                <p className="text-2xl font-bold">
                  {loading ? "..." : card.value}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {metricsCards.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold mb-4">Metrics &amp; Value</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-4">
            {metricsCards.map((card, i) => (
              <div
                key={i}
                className="bg-white/5 border border-white/10 rounded-2xl p-4 hover:bg-white/[0.07] transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-10 h-10 rounded-xl ${card.bg} flex items-center justify-center shrink-0`}
                  >
                    <card.icon className={`w-5 h-5 ${card.color}`} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-slate-400 font-medium truncate">
                      {card.label}
                    </p>
                    <p className="text-lg font-bold truncate">{card.value}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <section className="bg-white/5 border border-white/10 rounded-2xl p-6">
        <h3 className="text-lg font-semibold mb-4">Send campaign</h3>
        <p className="text-sm text-slate-400 mb-6">
          Select a campaign, add creators by name or handle, set offer rate and
          deadline, then send offers.
        </p>
        <div className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">
              Campaign
            </label>
            <select
              value={offerCampaignId}
              onChange={(e) => setOfferCampaignId(e.target.value)}
              className="w-full max-w-md bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:ring-2 focus:ring-white/20"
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
            <label className="block text-sm font-medium text-slate-300 mb-2">
              Add creators
            </label>
            <div className="flex flex-wrap gap-2 mb-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) =>
                  e.key === "Enter" &&
                  (e.preventDefault(), fetchSearchCreators())
                }
                placeholder="Search by name, email, or handle…"
                className="flex-1 min-w-[200px] bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:ring-2 focus:ring-white/20"
              />
              <button
                type="button"
                onClick={fetchSearchCreators}
                disabled={searchLoading || searchQuery.trim().length < 2}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/10 border border-white/10 text-sm font-medium text-white hover:bg-white/15 disabled:opacity-40"
              >
                <Search className="w-4 h-4" />
                Search
              </button>
            </div>
            {searchLoading && (
              <p className="text-xs text-slate-500 mb-2">Searching…</p>
            )}
            {searchResults.length > 0 && (
              <div className="mb-4 p-3 rounded-lg bg-white/5 border border-white/10 max-h-48 overflow-y-auto space-y-2">
                {searchResults.map((r) => (
                  <div
                    key={r.user_id}
                    className="flex items-center justify-between gap-2 text-sm"
                  >
                    <span className="text-slate-200">{r.display_name}</span>
                    <span className="text-slate-500 text-xs">{r.email}</span>
                    <button
                      type="button"
                      onClick={() => addCreatorFromSearch(r)}
                      className="px-2 py-1 rounded border border-white/20 text-xs font-medium text-white hover:bg-white/10"
                    >
                      Add
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="flex items-center gap-2 mb-2">
              <label className="text-xs text-slate-500">
                Or paste emails (one per line or CSV):
              </label>
              <input
                type="text"
                placeholder="Paste emails…"
                onPaste={(e) => {
                  const text = e.clipboardData?.getData("text");
                  if (text) addFromCsv(text);
                }}
                className="flex-1 max-w-xs bg-white/5 border border-white/10 rounded px-2 py-1 text-xs text-white placeholder-slate-500"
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
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-white/10 border border-white/10 text-sm"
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
          <div className="flex flex-wrap gap-6">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Offer rate (NGN)
              </label>
              <input
                type="number"
                min={0}
                value={offerRate}
                onChange={(e) => setOfferRate(e.target.value)}
                placeholder="0"
                className="w-40 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Deadline (optional)
              </label>
              <input
                type="datetime-local"
                value={offerDeadline}
                onChange={(e) => setOfferDeadline(e.target.value)}
                className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white"
              />
            </div>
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
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white font-medium text-sm hover:bg-emerald-500 disabled:opacity-40"
          >
            {sendingOffer
              ? "Sending…"
              : `Send offers (${selectedCreators.length})`}
          </button>
        </div>
      </section>

      <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
        <h3 className="text-lg font-semibold mb-6">Recent Signups</h3>
        <div className="space-y-4">
          {loading ? (
            <p className="text-slate-500 italic text-sm">Loading activity...</p>
          ) : recentUsers.length === 0 ? (
            <p className="text-slate-500 text-sm">No recent signups yet.</p>
          ) : (
            recentUsers.map((user, i) => (
              <div
                key={i}
                className="flex items-center justify-between py-2 border-b border-white/5 last:border-0"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-xs font-bold">
                    {user.full_name?.[0] || "U"}
                  </div>
                  <div>
                    <p className="text-sm font-medium">
                      {user.full_name || "New User"}
                    </p>
                    <p className="text-xs text-slate-500">{user.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${typeBadge(
                      user.account_type
                    )}`}
                  >
                    {user.account_type || "creator"}
                  </span>
                  <span className="text-[10px] text-slate-500">
                    {new Date(user.created_at).toLocaleDateString()}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="bg-white/5 border border-white/10 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-lg font-semibold">User controls</h3>
              <p className="text-sm text-slate-400">
                Ban, delete, or reset sessions for registered accounts.
              </p>
            </div>
            <button
              type="button"
              onClick={fetchAdminUsers}
              disabled={usersLoading}
              className="text-xs font-semibold uppercase tracking-wider text-slate-400 border border-white/10 px-3 py-1.5 rounded-full hover:border-white/30 disabled:opacity-40"
            >
              {usersLoading ? "Refreshing…" : "Refresh"}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="text-slate-400 text-[11px] uppercase tracking-wider border-b border-white/10">
                  <th className="px-4 py-2">User</th>
                  <th className="px-4 py-2">Type</th>
                  <th className="px-4 py-2">Status</th>
                  <th className="px-4 py-2 text-right">Sessions</th>
                  <th className="px-4 py-2 text-right">Joined</th>
                  <th className="px-4 py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {usersLoading ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-6 text-center text-slate-500 italic"
                    >
                      Loading users…
                    </td>
                  </tr>
                ) : adminUsers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-6 text-center text-slate-500 italic"
                    >
                      No users found.
                    </td>
                  </tr>
                ) : (
                  adminUsers.map((user) => (
                    <tr
                      key={user.user_id}
                      className="hover:bg-white/[0.02] transition-colors"
                    >
                      <td className="px-4 py-3">
                        <div className="text-sm font-semibold text-white">
                          {user.full_name || user.brand_name || "Creator"}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {user.email ?? "—"}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${typeBadge(
                            user.account_type ?? null
                          )}`}
                        >
                          {user.account_type ?? "creator"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${statusBadge(
                            user.status ?? null
                          )}`}
                        >
                          {user.status ?? "active"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right text-xs text-slate-400">
                        {user.force_logout_version ?? 0}
                      </td>
                      <td className="px-4 py-3 text-right text-xs text-slate-400">
                        {user.created_at
                          ? new Date(user.created_at).toLocaleDateString()
                          : "—"}
                      </td>
                      <td className="px-4 py-3 text-right flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleBan(user)}
                          disabled={userActionLoading === user.user_id}
                          className="px-2 py-1 rounded-full border text-[11px] font-semibold uppercase tracking-wider border-white/10 bg-white/5 text-slate-200 hover:border-white/30 disabled:opacity-40"
                        >
                          {user.status === "banned" ? "Unban" : "Ban"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleForceLogout(user.user_id)}
                          disabled={userActionLoading === user.user_id}
                          className="px-2 py-1 rounded-full border border-white/10 bg-white/5 text-[11px] font-semibold uppercase tracking-wider text-slate-200 hover:border-white/30 disabled:opacity-40"
                        >
                          Force logout
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteUser(user)}
                          disabled={userActionLoading === user.user_id}
                          className="px-2 py-1 rounded-full border border-red-500/40 bg-red-500/10 text-[11px] font-semibold uppercase tracking-wider text-red-300 hover:bg-red-500/20 disabled:opacity-40"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
