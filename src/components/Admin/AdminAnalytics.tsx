import React, { useMemo } from "react";
import {
  Users,
  UserPlus,
  Megaphone,
  Eye,
  Percent,
  Wallet,
  Banknote,
  BarChart3,
  RefreshCw,
  Loader2,
} from "lucide-react";
import { motion } from "motion/react";
import { formatCurrency } from "../../utils/currency";
import { useAdminAnalytics } from "../../hooks/useAdminData";
import { MetricCardSkeleton } from "./AdminSkeletons";

const fadeUp = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.25 },
};

export const AdminAnalytics: React.FC = () => {
  const { data: metrics, isLoading, isFetching, error, refetch } = useAdminAnalytics();
  const refreshing = isLoading || isFetching;

  const accountsCards = useMemo(
    () =>
      metrics
        ? [
            { label: "Total Accounts", value: metrics.totalAccounts, icon: Users, color: "text-blue-400", bg: "bg-blue-500/10" },
            { label: "Creators", value: metrics.totalCreators, icon: UserPlus, color: "text-emerald-400", bg: "bg-emerald-500/10" },
          ]
        : [],
    [metrics],
  );

  const campaignsCards = useMemo(
    () =>
      metrics
        ? [
            { label: "Total Campaigns", value: metrics.totalCampaigns, icon: Megaphone, color: "text-purple-400", bg: "bg-purple-500/10" },
            { label: "Total Views", value: metrics.totalViews.toLocaleString(), icon: Eye, color: "text-cyan-400", bg: "bg-cyan-500/10" },
            { label: "Avg Engagement", value: `${metrics.avgEngagement}%`, icon: Percent, color: "text-violet-400", bg: "bg-violet-500/10" },
          ]
        : [],
    [metrics],
  );

  const moneyCards = useMemo(
    () =>
      metrics
        ? [
            { label: "Spent on Campaigns", value: formatCurrency(metrics.totalSpentOnCampaigns), icon: Wallet, color: "text-amber-400", bg: "bg-amber-500/10" },
            { label: "Withdrawals", value: formatCurrency(metrics.totalWithdrawals), icon: Banknote, color: "text-rose-400", bg: "bg-rose-500/10" },
          ]
        : [],
    [metrics],
  );

  const renderCardGrid = (cards: typeof accountsCards, cols: string) => (
    <div className={`grid grid-cols-1 sm:grid-cols-2 ${cols} gap-3`}>
      {cards.map((card, i) => {
        const Icon = card.icon;
        return (
          <div
            key={i}
            className="bg-white/[0.02] border border-white/[0.06] rounded-xl p-4 sm:p-5 hover:bg-white/[0.04] transition-colors min-w-0"
          >
            <div className="flex items-center gap-3 mb-2 min-w-0">
              <div className={`w-9 h-9 rounded-lg ${card.bg} flex items-center justify-center shrink-0`}>
                <Icon className={`w-[18px] h-[18px] ${card.color}`} />
              </div>
              <p className="text-xs uppercase tracking-wide text-white/40 font-medium truncate">
                {card.label}
              </p>
            </div>
            <p className="text-xl sm:text-2xl font-semibold truncate tabular-nums">{card.value}</p>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight hidden lg:block">Platform Analytics</h1>
          <p className="text-sm text-white/40 mt-0 lg:mt-1 hidden lg:block">
            Platform-wide metrics: accounts, campaigns, engagement, and money.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-end min-h-[44px]">
        <button
          type="button"
          onClick={() => void refetch()}
          disabled={refreshing}
          className="inline-flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/40 border border-white/[0.08] px-4 py-2.5 rounded-lg hover:border-white/20 hover:text-white/60 disabled:opacity-40 flex-shrink-0 min-h-[44px] transition-all"
        >
          {refreshing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
          {refreshing ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      {isLoading ? (
        <div className="space-y-8">
          <div>
            <div className="h-4 w-32 bg-white/[0.06] rounded mb-3 animate-pulse" />
            <MetricCardSkeleton count={2} />
          </div>
          <div>
            <div className="h-4 w-40 bg-white/[0.06] rounded mb-3 animate-pulse" />
            <MetricCardSkeleton count={3} />
          </div>
          <div>
            <div className="h-4 w-20 bg-white/[0.06] rounded mb-3 animate-pulse" />
            <MetricCardSkeleton count={2} />
          </div>
        </div>
      ) : error ? (
        <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-8 text-center">
          <BarChart3 className="w-10 h-10 text-white/10 mx-auto mb-3" />
          <p className="text-sm text-white/40">{error instanceof Error ? error.message : "Failed to load analytics"}</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-4 text-xs text-blue-400 hover:text-blue-300 underline underline-offset-2 transition-colors"
          >
            Try again
          </button>
        </div>
      ) : !metrics ? (
        <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-8 text-center">
          <BarChart3 className="w-10 h-10 text-white/10 mx-auto mb-3" />
          <p className="text-sm text-white/30">No analytics data available.</p>
        </div>
      ) : (
        <motion.div {...fadeUp} className="space-y-8">
          <section>
            <h2 className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-3">
              Accounts & Creators
            </h2>
            {renderCardGrid(accountsCards, "lg:grid-cols-4")}
          </section>

          <section>
            <h2 className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-3">
              Campaigns & Content
            </h2>
            {renderCardGrid(campaignsCards, "lg:grid-cols-5")}
          </section>

          <section>
            <h2 className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-3">
              Money
            </h2>
            {renderCardGrid(moneyCards, "lg:grid-cols-4")}
          </section>
        </motion.div>
      )}
    </div>
  );
};
