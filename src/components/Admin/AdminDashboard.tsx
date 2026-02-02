import React, { useEffect, useState, useCallback } from "react";
import { Users, TrendingUp, DollarSign, UserPlus, Search, Upload, X } from "lucide-react";
import { supabase } from "../../utils/supabase/client";
import { formatCurrency } from "../../utils/currency";
import { toast } from "sonner";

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

const ADMIN_FUNCTION_BASE =
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/make-server-8061e72e`;
const ADMIN_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? "";

export const AdminDashboard: React.FC = () => {
    const [stats, setStats] = useState({
        totalUsers: 0,
        newUsersToday: 0,
        activeCampaigns: 0,
        totalVolume: 0,
    });
    const [recentUsers, setRecentUsers] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [adminUsers, setAdminUsers] = useState<AdminUserRow[]>([]);
    const [usersLoading, setUsersLoading] = useState(false);
    const [adminCampaigns, setAdminCampaigns] = useState<AdminCampaignSummary[]>([]);
    const [campaignsLoading, setCampaignsLoading] = useState(false);
    const [offerCampaignId, setOfferCampaignId] = useState("");
    const [offerRate, setOfferRate] = useState("");
    const [offerDeadline, setOfferDeadline] = useState("");
    const [sendingOffer, setSendingOffer] = useState(false);
    const [userActionLoading, setUserActionLoading] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState<AdminCreatorSearchResult[]>([]);
    const [searchLoading, setSearchLoading] = useState(false);
    const [selectedCreators, setSelectedCreators] = useState<SelectedCreator[]>([]);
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
            const data = await adminFetch("/admin/users");
            setAdminUsers(data.users ?? []);
        } catch (error) {
            console.error("Admin users fetch failed:", error);
            toast.error("Failed to load admin users");
        } finally {
            setUsersLoading(false);
        }
    };

    const fetchAdminCampaigns = async () => {
        setCampaignsLoading(true);
        try {
            const { error, data } = await supabase
                .from("campaigns")
                .select("campaign_id,brand,title,platform,compensation")
                .order("created_at", { ascending: false })
                .limit(50);
            if (error) throw error;
            const list = (data ?? []) as AdminCampaignSummary[];
            setAdminCampaigns(list);
            if (!offerCampaignId && list.length > 0) {
                setOfferCampaignId(list[0].campaign_id);
            }
        } catch (err) {
            console.error("Campaign fetch failed:", err);
            toast.error("Failed to load campaigns");
        } finally {
            setCampaignsLoading(false);
        }
    };

    useEffect(() => {
        fetchAdminUsers();
        fetchAdminCampaigns();
    }, []);

    useEffect(() => {
        if (!offerCampaignId && adminCampaigns.length > 0) {
            setOfferCampaignId(adminCampaigns[0].campaign_id);
        }
    }, [adminCampaigns, offerCampaignId]);

    const runAdminUserAction = async (path: string, method: RequestInit["method"]) => {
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

    const fetchSearchCreators = useCallback(async () => {
        const q = searchQuery.trim();
        if (q.length < 2) {
            setSearchResults([]);
            return;
        }
        setSearchLoading(true);
        try {
            const data = (await adminFetch(
                `/admin/creators/search?q=${encodeURIComponent(q)}&limit=30`
            )) as { creators?: AdminCreatorSearchResult[] };
            setSearchResults(data.creators ?? []);
        } catch {
            setSearchResults([]);
        } finally {
            setSearchLoading(false);
        }
    }, [searchQuery]);

    const addCreatorFromSearch = (c: AdminCreatorSearchResult) => {
        setSelectedCreators((prev) => {
            if (prev.some((x) => x.email.toLowerCase() === c.email.toLowerCase())) return prev;
            return [...prev, { email: c.email, display_name: c.display_name }];
        });
    };

    const removeCreator = (email: string) => {
        setSelectedCreators((prev) => prev.filter((x) => x.email.toLowerCase() !== email.toLowerCase()));
    };

    const addFromCsv = (file: File) => {
        setCsvError("");
        const reader = new FileReader();
        reader.onload = () => {
            try {
                const text = String(reader.result ?? "");
                const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
                if (lines.length === 0) {
                    setCsvError("CSV is empty");
                    return;
                }
                const header = lines[0].toLowerCase();
                const emailIdx = header.includes("email") ? header.split(",").map((h) => h.trim().toLowerCase()).indexOf("email") : 0;
                const nameIdx = header.includes("name") ? header.split(",").map((h) => h.trim().toLowerCase()).indexOf("name") : -1;
                const rows = lines.slice(1);
                const added: SelectedCreator[] = [];
                const seen = new Set<string>();
                for (const line of rows) {
                    const cols = line.split(",").map((c) => c.trim());
                    const email = (cols[emailIdx] ?? "").trim();
                    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) continue;
                    const key = email.toLowerCase();
                    if (seen.has(key)) continue;
                    seen.add(key);
                    added.push({
                        email,
                        display_name: nameIdx >= 0 && cols[nameIdx] ? cols[nameIdx] : undefined,
                    });
                }
                setSelectedCreators((prev) => {
                    const next = [...prev];
                    for (const a of added) {
                        if (next.some((x) => x.email.toLowerCase() === a.email.toLowerCase())) continue;
                        next.push(a);
                    }
                    return next;
                });
                if (added.length === 0) setCsvError("No valid email column or rows found. Use 'email' (and optional 'name') columns.");
                else toast.success(`Added ${added.length} creator(s) from CSV`);
            } catch {
                setCsvError("Invalid CSV format");
            }
        };
        reader.readAsText(file);
    };

    const handleSendOfferBulk = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!offerCampaignId) {
            toast.error("Select a campaign");
            return;
        }
        if (selectedCreators.length === 0) {
            toast.error("Add at least one creator (search or import CSV)");
            return;
        }
        const parsedRate = Number(offerRate);
        if (Number.isNaN(parsedRate) || parsedRate < 0) {
            toast.error("Valid rate is required");
            return;
        }
        setSendingOffer(true);
        try {
            const data = (await adminFetch("/admin/send-offer-bulk", {
                method: "POST",
                body: JSON.stringify({
                    campaignId: offerCampaignId,
                    creators: selectedCreators.map((c) => ({ email: c.email })),
                    rate: parsedRate,
                    deadline: offerDeadline.trim() || undefined,
                }),
            })) as { ok?: boolean; sent?: number; skipped?: number; errors?: { email?: string; error?: string }[] };
            const sent = data.sent ?? 0;
            const skipped = data.skipped ?? 0;
            const errors = data.errors ?? [];
            if (sent > 0) toast.success(`Sent ${sent} offer(s)`);
            if (skipped > 0 || errors.length > 0) {
                const detail = errors.slice(0, 3).map((e) => `${e.email}: ${e.error}`).join("; ");
                toast.info(`Skipped: ${skipped}. ${detail}${errors.length > 3 ? "…" : ""}`);
            }
            setSelectedCreators([]);
            setOfferRate("");
            setOfferDeadline("");
            setSearchResults([]);
        } catch (err) {
            console.error("Send offers failed:", err);
            toast.error(err instanceof Error ? err.message : "Failed to send offers");
        } finally {
            setSendingOffer(false);
        }
    };
    const cards = [
        { label: "Total Users", value: stats.totalUsers, icon: Users, color: "text-blue-500", bg: "bg-blue-500/10" },
        { label: "New Users (Today)", value: `+${stats.newUsersToday}`, icon: UserPlus, color: "text-emerald-500", bg: "bg-emerald-500/10" },
        { label: "Active Campaigns", value: stats.activeCampaigns, icon: TrendingUp, color: "text-purple-500", bg: "bg-purple-500/10" },
        { label: "Total Volume", value: `₦${stats.totalVolume.toLocaleString()}`, icon: DollarSign, color: "text-amber-500", bg: "bg-amber-500/10" },
    ];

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

    const selectedCampaign = adminCampaigns.find((campaign) => campaign.campaign_id === offerCampaignId);

    return (
        <div className="space-y-8">
            <div>
                <h1 className="text-3xl font-bold mb-2">Platform Overview</h1>
                <p className="text-slate-400">Welcome back, Admin. Here's what's happening today.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {cards.map((card, i) => (
                    <div key={i} className="bg-white/5 border border-white/10 rounded-2xl p-6 hover:bg-white/[0.07] transition-colors">
                        <div className="flex items-center gap-4">
                            <div className={`w-12 h-12 rounded-xl ${card.bg} flex items-center justify-center`}>
                                <card.icon className={`w-6 h-6 ${card.color}`} />
                            </div>
                            <div>
                                <p className="text-sm text-slate-400 font-medium">{card.label}</p>
                                <p className="text-2xl font-bold">{loading ? "..." : card.value}</p>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                <h3 className="text-lg font-semibold mb-6">Recent Signups</h3>
                <div className="space-y-4">
                    {loading ? (
                        <p className="text-slate-500 italic text-sm">Loading activity...</p>
                    ) : recentUsers.length === 0 ? (
                        <p className="text-slate-500 text-sm">No recent signups yet.</p>
                    ) : (
                        recentUsers.map((user, i) => (
                            <div key={i} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
                                <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-xs font-bold">
                                        {user.full_name?.[0] || 'U'}
                                    </div>
                                    <div>
                                        <p className="text-sm font-medium">{user.full_name || 'New User'}</p>
                                        <p className="text-xs text-slate-500">{user.email}</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${typeBadge(user.account_type)}`}>
                                        {user.account_type || 'creator'}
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
                                        <td colSpan={6} className="px-4 py-6 text-center text-slate-500 italic">
                                            Loading users…
                                        </td>
                                    </tr>
                                ) : adminUsers.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="px-4 py-6 text-center text-slate-500 italic">
                                            No users found.
                                        </td>
                                    </tr>
                                ) : (
                                    adminUsers.map((user) => (
                                        <tr key={user.user_id} className="hover:bg-white/[0.02] transition-colors">
                                            <td className="px-4 py-3">
                                                <div className="text-sm font-semibold text-white">
                                                    {user.full_name || user.brand_name || "Creator"}
                                                </div>
                                                <div className="text-[11px] text-slate-500">
                                                    {user.email ?? "—"}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${typeBadge(user.account_type ?? null)}`}>
                                                    {user.account_type ?? "creator"}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3">
                                                <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${statusBadge(user.status ?? null)}`}>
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

                <section className="bg-white/5 border border-white/10 rounded-2xl p-6">
                    <div className="flex items-center justify-between mb-4">
                        <div>
                            <h3 className="text-lg font-semibold">Send campaign</h3>
                            <p className="text-sm text-slate-400">
                                Deliver campaigns to creators (Instagram, TikTok, YouTube). Search by email or name, or import a CSV.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={fetchAdminCampaigns}
                            disabled={campaignsLoading}
                            className="text-xs font-semibold uppercase tracking-wider text-slate-400 border border-white/10 px-3 py-1.5 rounded-full hover:border-white/30 disabled:opacity-40"
                        >
                            {campaignsLoading ? "Refreshing…" : "Refresh campaigns"}
                        </button>
                    </div>
                    <form onSubmit={handleSendOfferBulk} className="space-y-4">
                        <div>
                            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1 block">
                                Campaign
                            </label>
                            <select
                                value={offerCampaignId}
                                onChange={(e) => setOfferCampaignId(e.target.value)}
                                className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white focus:border-[#0ea5e9] focus:outline-none"
                            >
                                {adminCampaigns.length === 0 ? (
                                    <option value="">No campaigns yet</option>
                                ) : (
                                    adminCampaigns.map((campaign) => (
                                        <option key={campaign.campaign_id} value={campaign.campaign_id}>
                                            {campaign.brand} — {campaign.title} ({campaign.platform})
                                        </option>
                                    ))
                                )}
                            </select>
                        </div>
                        <div>
                            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1 block">
                                Add creators
                            </label>
                            <div className="flex gap-2 flex-wrap">
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), fetchSearchCreators())}
                                    placeholder="Search by email or name (min 2 chars)"
                                    className="flex-1 min-w-[200px] px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white placeholder-slate-500 focus:border-[#0ea5e9] focus:outline-none"
                                />
                                <button
                                    type="button"
                                    onClick={fetchSearchCreators}
                                    disabled={searchLoading || searchQuery.trim().length < 2}
                                    className="px-4 py-2.5 rounded-lg bg-white/10 text-white text-sm font-medium hover:bg-white/15 disabled:opacity-50 inline-flex items-center gap-2"
                                >
                                    <Search className="w-4 h-4" />
                                    {searchLoading ? "Searching…" : "Search"}
                                </button>
                                <label className="px-4 py-2.5 rounded-lg bg-white/10 text-white text-sm font-medium hover:bg-white/15 cursor-pointer inline-flex items-center gap-2">
                                    <Upload className="w-4 h-4" />
                                    Import CSV
                                    <input
                                        type="file"
                                        accept=".csv,.txt"
                                        className="sr-only"
                                        onChange={(e) => {
                                            const f = e.target.files?.[0];
                                            if (f) addFromCsv(f);
                                            e.target.value = "";
                                        }}
                                    />
                                </label>
                            </div>
                            {csvError && <p className="text-xs text-red-400 mt-1">{csvError}</p>}
                            {searchResults.length > 0 && (
                                <div className="mt-2 max-h-48 overflow-y-auto rounded-lg border border-white/10 bg-white/[0.02] p-2 space-y-1">
                                    {searchResults.map((c) => (
                                        <div
                                            key={c.user_id}
                                            className="flex items-center justify-between gap-2 py-1.5 px-2 rounded hover:bg-white/5"
                                        >
                                            <div className="min-w-0">
                                                <p className="text-sm font-medium text-white truncate">{c.display_name || c.email}</p>
                                                <p className="text-xs text-slate-400 truncate">{c.email}</p>
                                                <div className="flex gap-1 mt-0.5 flex-wrap">
                                                    {c.platforms.map((p) => (
                                                        <span
                                                            key={p.platform}
                                                            className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-slate-400"
                                                        >
                                                            {p.platform} @{p.handle}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => addCreatorFromSearch(c)}
                                                className="shrink-0 text-xs font-medium text-[#0ea5e9] hover:underline"
                                            >
                                                Add
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                        {selectedCreators.length > 0 && (
                            <div>
                                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1 block">
                                    Selected ({selectedCreators.length})
                                </label>
                                <div className="max-h-40 overflow-y-auto rounded-lg border border-white/10 bg-white/[0.02] p-2 space-y-1">
                                    {selectedCreators.map((c) => (
                                        <div
                                            key={c.email}
                                            className="flex items-center justify-between gap-2 py-1.5 px-2 rounded hover:bg-white/5"
                                        >
                                            <span className="text-sm text-white truncate">{c.display_name || c.email}</span>
                                            <span className="text-xs text-slate-400 truncate max-w-[180px]">{c.email}</span>
                                            <button
                                                type="button"
                                                onClick={() => removeCreator(c.email)}
                                                className="shrink-0 p-1 text-slate-400 hover:text-red-400 rounded"
                                                aria-label="Remove"
                                            >
                                                <X className="w-4 h-4" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setSelectedCreators([])}
                                    className="mt-1 text-xs text-slate-400 hover:text-white"
                                >
                                    Clear all
                                </button>
                            </div>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1 block">
                                    Offer rate (NGN)
                                </label>
                                <input
                                    type="number"
                                    min={0}
                                    step={0.01}
                                    value={offerRate}
                                    onChange={(e) => setOfferRate(e.target.value)}
                                    className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white placeholder-slate-500 focus:border-[#0ea5e9] focus:outline-none"
                                    placeholder={selectedCampaign?.compensation ? formatCurrency(selectedCampaign.compensation) : "e.g. 50000"}
                                />
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1 block">
                                    Deadline
                                </label>
                                <input
                                    type="date"
                                    value={offerDeadline}
                                    onChange={(e) => setOfferDeadline(e.target.value)}
                                    className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white focus:border-[#0ea5e9] focus:outline-none"
                                />
                            </div>
                        </div>
                        {selectedCampaign && (
                            <p className="text-[11px] text-slate-500">
                                {selectedCampaign.platform.toUpperCase()} · Suggested compensation{" "}
                                {selectedCampaign.compensation
                                    ? formatCurrency(selectedCampaign.compensation)
                                    : "—"}
                            </p>
                        )}
                        <div className="flex justify-end">
                            <button
                                type="submit"
                                disabled={sendingOffer || campaignsLoading || selectedCreators.length === 0}
                                className="px-4 py-2.5 rounded-lg bg-[#0ea5e9] text-white text-sm font-semibold hover:bg-[#0ea5e9]/90 disabled:opacity-50"
                            >
                                {sendingOffer ? "Sending…" : `Send offers (${selectedCreators.length})`}
                            </button>
                        </div>
                    </form>
                </section>
            </div>
        </div>
    );
};
