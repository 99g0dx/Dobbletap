import React, { useEffect, useState } from "react";
import {
  Users,
  UserPlus,
  Megaphone,
  Eye,
  Percent,
  Wallet,
  Banknote,
} from "lucide-react";
import { supabase } from "../../utils/supabase/client";
import { formatCurrency } from "../../utils/currency";
import { toast } from "sonner";

const ADMIN_FUNCTION_BASE = `${
  import.meta.env.VITE_SUPABASE_URL
}/functions/v1/make-server-8061e72e`;
const ADMIN_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? "";

interface AdminStats {
  totalAccounts: number;
  totalCampaigns: number;
  totalCreators: number;
  totalViews: number;
  avgEngagement: number;
  totalSpentOnCampaigns: number;
  totalWithdrawals: number;
}

export const AdminAnalytics: React.FC = () => {
  const [metrics, setMetrics] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchStats = async () => {
      setLoading(true);
      setError(null);
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session?.access_token) {
          setError("Not authenticated");
          return;
        }
        const res = await fetch(`${ADMIN_FUNCTION_BASE}/admin/stats`, {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            apikey: ADMIN_ANON_KEY,
          },
        });
        const result = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(result?.error ?? "Failed to load analytics");
          toast.error(result?.error ?? "Failed to load analytics");
          return;
        }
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
      } catch (err) {
        console.error("Admin analytics fetch error:", err);
        setError("Failed to load analytics");
        toast.error("Failed to load analytics");
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  const accountsCards = metrics
    ? [
        {
          label: "Total Accounts",
          value: metrics.totalAccounts,
          icon: Users,
          color: "text-blue-400",
          bg: "bg-blue-500/10",
        },
        {
          label: "Creators",
          value: metrics.totalCreators,
          icon: UserPlus,
          color: "text-emerald-400",
          bg: "bg-emerald-500/10",
        },
      ]
    : [];

  const campaignsCards = metrics
    ? [
        {
          label: "Total Campaigns",
          value: metrics.totalCampaigns,
          icon: Megaphone,
          color: "text-purple-400",
          bg: "bg-purple-500/10",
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
      ]
    : [];

  const moneyCards = metrics
    ? [
        {
          label: "Spent on Campaigns",
          value: formatCurrency(metrics.totalSpentOnCampaigns),
          icon: Wallet,
          color: "text-amber-400",
          bg: "bg-amber-500/10",
        },
        {
          label: "Withdrawals",
          value: formatCurrency(metrics.totalWithdrawals),
          icon: Banknote,
          color: "text-rose-400",
          bg: "bg-rose-500/10",
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Platform Analytics</h1>
        <p className="text-slate-400">
          Platform-wide metrics: accounts, campaigns, engagement, and money.
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-6 h-6 border-2 border-white/20 border-t-white rounded-full animate-spin" />
        </div>
      ) : error ? (
        <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-6 text-center text-slate-400">
          {error}
        </div>
      ) : !metrics ? (
        <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-6 text-center text-slate-500">
          No analytics data available.
        </div>
      ) : (
        <div className="space-y-6">
          <section>
            <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wider mb-3">
              Accounts & Creators
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {accountsCards.map((card, i) => {
                const Icon = card.icon;
                return (
                  <div
                    key={i}
                    className="bg-white/[0.02] border border-white/[0.06] rounded-xl p-4"
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <div
                        className={`w-9 h-9 rounded-lg ${card.bg} flex items-center justify-center shrink-0`}
                      >
                        <Icon className={`w-[18px] h-[18px] ${card.color}`} />
                      </div>
                      <p className="text-xs text-zinc-500 font-medium">
                        {card.label}
                      </p>
                    </div>
                    <p className="text-lg font-bold truncate">{card.value}</p>
                  </div>
                );
              })}
            </div>
          </section>

          <section>
            <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wider mb-3">
              Campaigns & Content
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {campaignsCards.map((card, i) => {
                const Icon = card.icon;
                return (
                  <div
                    key={i}
                    className="bg-white/[0.02] border border-white/[0.06] rounded-xl p-4"
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <div
                        className={`w-9 h-9 rounded-lg ${card.bg} flex items-center justify-center shrink-0`}
                      >
                        <Icon className={`w-[18px] h-[18px] ${card.color}`} />
                      </div>
                      <p className="text-xs text-zinc-500 font-medium">
                        {card.label}
                      </p>
                    </div>
                    <p className="text-lg font-bold truncate">{card.value}</p>
                  </div>
                );
              })}
            </div>
          </section>

          <section>
            <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wider mb-3">
              Money
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {moneyCards.map((card, i) => {
                const Icon = card.icon;
                return (
                  <div
                    key={i}
                    className="bg-white/[0.02] border border-white/[0.06] rounded-xl p-4"
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <div
                        className={`w-9 h-9 rounded-lg ${card.bg} flex items-center justify-center shrink-0`}
                      >
                        <Icon className={`w-[18px] h-[18px] ${card.color}`} />
                      </div>
                      <p className="text-xs text-zinc-500 font-medium">
                        {card.label}
                      </p>
                    </div>
                    <p className="text-lg font-bold truncate">{card.value}</p>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
