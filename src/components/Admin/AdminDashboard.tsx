import React, { useEffect, useState } from "react";
import { Users, TrendingUp, DollarSign, UserPlus } from "lucide-react";
import { supabase } from "../../utils/supabase/client";

export const AdminDashboard: React.FC = () => {
    const [stats, setStats] = useState({
        totalUsers: 0,
        newUsersToday: 0,
        activeCampaigns: 0,
        totalVolume: 0,
    });
    const [recentUsers, setRecentUsers] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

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
        </div>
    );
};
