import {
  TrendingUp,
  Eye,
  CheckCircle2,
  Send,
  Heart,
  Target,
  DollarSign,
} from "lucide-react";
import { motion } from "motion/react";
import { EngagementChart } from "./EngagementChart";
import { formatCurrency, Currency } from "../utils/currency";
import { useState } from "react";

interface InsightsOverviewProps {
  metrics: {
    postsSubmitted: number;
    postsApproved: number;
    postsPublished: number;
    totalViews: number;
    totalEngagements: number;
    avgViewsPerPost: number;
    engagementRate: number;
    earningsUnlocked: number;
    earningsPending: number;
  };
  engagementData: Array<{
    date: string;
    engagements: number;
    views: number;
    likes: number;
    comments: number;
    shares: number;
  }>;
  /** Date range for chart (7d / 30d / 90d); matches Insights filter */
  defaultRange?: "7d" | "30d" | "90d";
  secondaryInsights?: {
    completionRate: number;
    avgTimeToPost: number;
    verificationSuccessRate: number;
  };
  currency?: Currency;
}

export function InsightsOverview({
  metrics,
  engagementData,
  defaultRange = "30d",
  secondaryInsights,
  currency = "NGN",
}: InsightsOverviewProps) {
  const [showSecondary, setShowSecondary] = useState(false);

  const keyMetrics = [
    {
      label: "Total views",
      value: metrics.totalViews.toLocaleString(),
      icon: Eye,
      color: "text-blue-400",
      bgColor: "bg-blue-500/10",
      borderColor: "border-blue-500/20",
    },
    {
      label: "Engagement rate",
      value: `${metrics.engagementRate.toFixed(1)}%`,
      icon: TrendingUp,
      color: "text-amber-400",
      bgColor: "bg-amber-500/10",
      borderColor: "border-amber-500/20",
    },
    {
      label: "Unlocked earnings",
      value: formatCurrency(metrics.earningsUnlocked, currency),
      icon: DollarSign,
      color: "text-emerald-400",
      bgColor: "bg-emerald-500/10",
      borderColor: "border-emerald-500/20",
    },
    {
      label: "Posts published",
      value: metrics.postsPublished,
      icon: CheckCircle2,
      color: "text-purple-400",
      bgColor: "bg-purple-500/10",
      borderColor: "border-purple-500/20",
    },
  ];

  const summaryCards = [
    { label: "Posts submitted", value: metrics.postsSubmitted, icon: Send },
    { label: "Posts approved", value: metrics.postsApproved, icon: CheckCircle2 },
    { label: "Total engagements", value: metrics.totalEngagements.toLocaleString(), icon: Heart },
    { label: "Avg views/post", value: Math.round(metrics.avgViewsPerPost).toLocaleString(), icon: Target },
  ];

  return (
    <div className="space-y-8">
      {/* Key metrics first — critical at a glance */}
      <section aria-label="Key metrics">
        <h2 className="text-sm font-medium text-slate-500 mb-3">At a glance</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {keyMetrics.map((stat, index) => {
            const Icon = stat.icon;
            return (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className="bg-[#0D0D0D]/50 border border-white/[0.06] rounded-xl p-4"
              >
                <div className={`w-8 h-8 rounded-lg ${stat.bgColor} border ${stat.borderColor} flex items-center justify-center mb-2`}>
                  <Icon className={`w-4 h-4 ${stat.color}`} />
                </div>
                <div className="text-xl sm:text-2xl font-bold text-white truncate">{stat.value}</div>
                <div className="text-xs text-slate-500 mt-0.5">{stat.label}</div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Chart — clear purpose */}
      <section aria-label="Performance over time">
        <h2 className="text-base font-semibold text-white mb-1">Performance over time</h2>
        <p className="text-xs text-slate-500 mb-4">Views and engagement by date</p>
        {engagementData.length === 0 ? (
          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-8 text-center">
            <p className="text-sm text-slate-500">No engagement data for this period yet.</p>
          </div>
        ) : (
          <EngagementChart
            data={engagementData}
            defaultMetric="engagements"
            defaultRange={defaultRange}
          />
        )}
      </section>

      {/* Full summary — expand context */}
      <section aria-label="Full summary">
        <h2 className="text-sm font-medium text-slate-500 mb-3">All metrics</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {summaryCards.map((stat, index) => {
            const Icon = stat.icon;
            return (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 + index * 0.03 }}
                className="bg-white/[0.03] border border-white/[0.06] rounded-lg p-3"
              >
                <Icon className="w-4 h-4 text-slate-500 mb-1.5" />
                <div className="text-lg font-semibold text-white">{stat.value}</div>
                <div className="text-[11px] text-slate-500">{stat.label}</div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Secondary insights — optional, collapsible */}
      {secondaryInsights && (
        <section aria-label="Additional insights">
          <button
            type="button"
            onClick={() => setShowSecondary(!showSecondary)}
            className="w-full text-left flex items-center gap-2 py-2 text-sm text-slate-500 hover:text-slate-300 transition-colors"
          >
            <span className="text-slate-400" aria-hidden>{showSecondary ? "▼" : "▶"}</span>
            <span className="font-medium">More insights</span>
          </button>
          {showSecondary && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2"
            >
              <div className="bg-white/[0.03] border border-white/[0.06] rounded-lg p-4">
                <p className="text-xs text-slate-500 mb-1">Completion rate</p>
                <p className="text-2xl font-bold text-white">{secondaryInsights.completionRate.toFixed(0)}%</p>
                <p className="text-[11px] text-slate-500">Of accepted campaigns</p>
              </div>
              <div className="bg-white/[0.03] border border-white/[0.06] rounded-lg p-4">
                <p className="text-xs text-slate-500 mb-1">Avg time to post</p>
                <p className="text-2xl font-bold text-white">{secondaryInsights.avgTimeToPost}d</p>
                <p className="text-[11px] text-slate-500">Approval to publish</p>
              </div>
              <div className="bg-white/[0.03] border border-white/[0.06] rounded-lg p-4">
                <p className="text-xs text-slate-500 mb-1">Verification success</p>
                <p className="text-2xl font-bold text-white">{secondaryInsights.verificationSuccessRate.toFixed(0)}%</p>
                <p className="text-[11px] text-slate-500">Verified first try</p>
              </div>
            </motion.div>
          )}
        </section>
      )}
    </div>
  );
}
