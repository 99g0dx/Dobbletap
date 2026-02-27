import {
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  Briefcase,
  ChevronRight,
  Clock,
  ArrowUpRight,
  Sparkles,
} from "lucide-react";
import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import type { Campaign } from "../app-types";
import { formatCurrency, Currency } from "../utils/currency";
import { CreatorSetupGuide } from "./CreatorSetupGuide";
import type { CreatorProfileRow, CreatorSocialRow, CreatorPackageRow } from "./CreatorProfile/types";

interface HomeProps {
  walletBalance: {
    available: number;
    pending: number;
    lifetime: number;
  };
  workSummary: {
    pendingOffers: number;
    needsAction: number;
    activeCampaigns: number;
    nextDeadline?: {
      campaign: string;
      date: string;
      daysLeft: number;
    };
  };
  engagementData: Array<{
    date: string;
    engagements: number;
    views: number;
    likes: number;
    comments: number;
    shares: number;
  }>;
  priorityItems: Array<{
    id: string;
    type: "offer" | "revision" | "post_link" | "proof";
    campaign: string;
    message: string;
    urgent: boolean;
    campaignRef?: Campaign;
  }>;
  onViewOffers: () => void;
  onViewNeedsAction: () => void;
  onViewCampaigns: () => void;
  onHandlePriority: (item: {
    id: string;
    type: string;
    campaignRef?: Campaign;
  }) => void;
  onWithdraw: () => void;
  onNavigateToWallet: () => void;
  currency?: Currency;
  userDisplayName?: string;
  profile?: { fullName: string; brandName: string; email: string; phone: string } | null;
  creatorProfile?: CreatorProfileRow | null;
  creatorSocial?: CreatorSocialRow[];
  creatorPackages?: CreatorPackageRow[];
  bankAccount?: { id: string; bankName: string; bankCode?: string; accountNumber: string; accountName: string };
  onNavigateToProfile?: () => void;
  creatorTier?: string;
  tierProgress?: {
    tier: string;
    completed_count: number;
    next_tier: string | null;
    completions_needed_for_next: number;
  } | null;
}

const TIER_CONFIG: Record<string, { label: string; color: string; ring: string; bar: string }> = {
  elite:    { label: "Elite Creator",    color: "text-amber-400",   ring: "border-amber-500/30 bg-amber-500/10",   bar: "bg-amber-400" },
  pro:      { label: "Pro Creator",      color: "text-sky-400",     ring: "border-sky-500/30 bg-sky-500/10",       bar: "bg-sky-400" },
  building: { label: "Building Creator", color: "text-emerald-400", ring: "border-emerald-500/30 bg-emerald-500/10", bar: "bg-emerald-400" },
  rising:   { label: "Rising Creator",   color: "text-slate-400",   ring: "border-slate-500/30 bg-slate-500/10",   bar: "bg-slate-400" },
};

const PRIORITY_CTA: Record<string, string> = {
  offer:     "Review Offer →",
  revision:  "Fix & Resubmit →",
  post_link: "Submit Link →",
  proof:     "Upload Proof →",
};

const EngagementChart = lazy(() =>
  import("./EngagementChart").then((m) => ({ default: m.EngagementChart })),
);

export function Home({
  walletBalance,
  workSummary,
  engagementData,
  priorityItems,
  onViewOffers,
  onViewNeedsAction,
  onViewCampaigns,
  onHandlePriority,
  onWithdraw,
  onNavigateToWallet,
  currency = "NGN",
  userDisplayName,
  profile: setupProfile,
  creatorProfile,
  creatorSocial = [],
  creatorPackages = [],
  bankAccount,
  onNavigateToProfile,
  creatorTier,
  tierProgress,
}: HomeProps) {
  const tier = TIER_CONFIG[creatorTier ?? "rising"] ?? TIER_CONFIG.rising;
  const chartSectionRef = useRef<HTMLDivElement | null>(null);
  const [shouldLoadChart, setShouldLoadChart] = useState(false);

  // Tier progress percentage (capped at 100)
  const tierMax = (tierProgress?.completed_count ?? 0) + (tierProgress?.completions_needed_for_next ?? 0);
  const tierPct = tierMax > 0
    ? Math.min(100, Math.round(((tierProgress?.completed_count ?? 0) / tierMax) * 100))
    : 100;

  const totalUrgent = workSummary.pendingOffers + workSummary.needsAction;
  const greeting = userDisplayName ? `Welcome back, ${userDisplayName}` : "Welcome back";

  useEffect(() => {
    if (!engagementData.length || shouldLoadChart) return;
    const section = chartSectionRef.current;
    if (!section || typeof window === "undefined") {
      setShouldLoadChart(true);
      return;
    }
    if (!("IntersectionObserver" in window)) {
      setShouldLoadChart(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        setShouldLoadChart(true);
        observer.disconnect();
      },
      { rootMargin: "220px 0px" },
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, [engagementData.length, shouldLoadChart]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-8 space-y-4 sm:space-y-6 lg:space-y-8">

      {/* ── Page header ── */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">{greeting}</h1>
        {totalUrgent > 0 ? (
          <p className="text-sm text-red-400 mt-1">
            {totalUrgent} item{totalUrgent !== 1 ? "s" : ""} need your attention
          </p>
        ) : (
          <p className="text-sm text-slate-300 mt-1">Here's your overview for today</p>
        )}
      </div>

      {/* ── Setup guide ── */}
      {onNavigateToProfile && (
        <CreatorSetupGuide
          profile={setupProfile ?? null}
          creatorProfile={creatorProfile ?? null}
          creatorSocial={creatorSocial}
          creatorPackages={creatorPackages}
          bankAccount={bankAccount}
          onNavigateToProfile={onNavigateToProfile}
          hideWhenComplete
        />
      )}

      {/* ── Wallet + Tier hero card ── */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-[#0D0D0D]/50 border border-white/[0.06] rounded-xl p-5 sm:p-6"
      >
        {/* Balances */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5">
          <div className="space-y-4">
            <div>
              <p className="text-xs text-slate-500 mb-1 uppercase tracking-wider">Available balance</p>
              <p className="text-3xl sm:text-4xl font-bold text-white tabular-nums">
                {formatCurrency(walletBalance.available, currency)}
              </p>
            </div>
            <div className="flex items-center gap-6">
              <div>
                <p className="text-xs text-slate-500 mb-0.5">Pending</p>
                <p className="text-base font-semibold text-amber-400 tabular-nums">
                  {formatCurrency(walletBalance.pending, currency)}
                </p>
              </div>
              <div className="h-8 w-px bg-white/[0.06]" />
              <div>
                <p className="text-xs text-slate-500 mb-0.5">Lifetime earned</p>
                <p className="text-base font-semibold text-emerald-400 tabular-nums">
                  {formatCurrency(walletBalance.lifetime, currency)}
                </p>
              </div>
            </div>
          </div>

          {/* Wallet CTAs */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onWithdraw}
              className="px-5 py-2.5 bg-white text-black rounded-lg text-sm font-semibold hover:bg-white/90 transition-colors"
            >
              Withdraw Earnings
            </button>
            <button
              type="button"
              onClick={onNavigateToWallet}
              className="px-4 py-2.5 text-slate-300 text-sm font-medium hover:text-white transition-colors flex items-center gap-1.5 border border-white/[0.08] rounded-lg hover:border-white/[0.16]"
            >
              View Wallet
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Tier progress — only when tier exists */}
        {creatorTier && (
          <div className="mt-5 pt-5 border-t border-white/[0.06]">
            <div className="flex items-center justify-between mb-2">
              <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-md border ${tier.ring} ${tier.color}`}>
                <Sparkles className="w-3 h-3" />
                {tier.label}
              </span>
              {tierProgress?.next_tier && tierProgress.completions_needed_for_next > 0 && (
                <span className="text-xs text-slate-500">
                  {tierProgress.completions_needed_for_next} campaign{tierProgress.completions_needed_for_next !== 1 ? "s" : ""} to {tierProgress.next_tier.charAt(0).toUpperCase() + tierProgress.next_tier.slice(1)}
                </span>
              )}
              {tierProgress?.tier === "elite" && (
                <span className="text-xs text-amber-400 font-medium">Top tier reached</span>
              )}
            </div>
            {tierProgress?.next_tier && (
              <div className="h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${tier.bar}`}
                  style={{ width: `${tierPct}%` }}
                />
              </div>
            )}
          </div>
        )}
      </motion.div>

      {/* ── Work summary cards ── */}
      <div>
        <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Your work queue</h2>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">

          {/* Pending Offers */}
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            onClick={onViewOffers}
            className={`text-left bg-[#0D0D0D]/50 border rounded-xl p-4 sm:p-5 cursor-pointer transition-all group ${
              workSummary.pendingOffers > 0
                ? "border-[#0ea5e9]/30 hover:border-[#0ea5e9]/60"
                : "border-white/[0.06] hover:border-white/[0.12]"
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="w-9 h-9 rounded-lg bg-[#0ea5e9]/10 border border-[#0ea5e9]/20 flex items-center justify-center">
                <Briefcase className="w-4 h-4 text-[#0ea5e9]" />
              </div>
              <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-slate-400 transition-colors" />
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-white tabular-nums mb-0.5">
              {workSummary.pendingOffers}
            </div>
            <div className="text-xs sm:text-sm text-slate-400">Pending Offers</div>
            {workSummary.pendingOffers > 0 && (
              <div className="text-xs text-[#0ea5e9] mt-1.5 font-medium">Tap to review</div>
            )}
          </motion.button>

          {/* Needs Action */}
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            onClick={onViewNeedsAction}
            className={`text-left bg-[#0D0D0D]/50 border rounded-xl p-4 sm:p-5 cursor-pointer transition-all group ${
              workSummary.needsAction > 0
                ? "border-red-500/30 hover:border-red-500/60"
                : "border-white/[0.06] hover:border-white/[0.12]"
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                workSummary.needsAction > 0
                  ? "bg-red-500/15 border border-red-500/30"
                  : "bg-red-500/10 border border-red-500/20"
              }`}>
                <AlertCircle className={`w-4 h-4 ${workSummary.needsAction > 0 ? "text-red-400" : "text-red-400/60"}`} />
              </div>
              <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-slate-400 transition-colors" />
            </div>
            <div className={`text-2xl sm:text-3xl font-bold tabular-nums mb-0.5 ${
              workSummary.needsAction > 0 ? "text-red-400" : "text-white"
            }`}>
              {workSummary.needsAction}
            </div>
            <div className="text-xs sm:text-sm text-slate-400">Needs Action</div>
            {workSummary.needsAction > 0 && (
              <div className="text-xs text-red-400 mt-1.5 font-medium">Action required</div>
            )}
          </motion.button>

          {/* Active Campaigns */}
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            onClick={onViewCampaigns}
            className="text-left col-span-2 lg:col-span-1 bg-[#0D0D0D]/50 border border-white/[0.06] rounded-xl p-4 sm:p-5 cursor-pointer hover:border-white/[0.12] transition-all group"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
                <TrendingUp className="w-4 h-4 text-emerald-400" />
              </div>
              <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-slate-400 transition-colors" />
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-white tabular-nums mb-0.5">
              {workSummary.activeCampaigns}
            </div>
            <div className="text-xs sm:text-sm text-slate-400">Active Campaigns</div>
            <div className="text-xs text-slate-600 mt-1.5">View all campaigns</div>
          </motion.button>
        </div>
      </div>

      {/* ── Deadline alert ── */}
      {workSummary.nextDeadline && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="bg-gradient-to-r from-amber-500/10 to-orange-500/10 border border-amber-500/20 rounded-xl p-4 sm:p-5"
        >
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center flex-shrink-0">
              <Clock className="w-5 h-5 text-amber-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs text-amber-400/70 font-medium uppercase tracking-wider mb-0.5">Upcoming deadline</p>
              <p className="text-sm font-semibold text-white truncate">{workSummary.nextDeadline.campaign}</p>
              <p className="text-xs text-slate-300 mt-0.5">{workSummary.nextDeadline.date}</p>
            </div>
            <div className="text-right flex-shrink-0">
              <div className="text-2xl sm:text-3xl font-bold text-amber-400 tabular-nums">
                {workSummary.nextDeadline.daysLeft}
              </div>
              <div className="text-xs text-slate-300">days left</div>
            </div>
          </div>
        </motion.div>
      )}

      {/* ── Priority actions ── */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Priority actions</h2>
          {priorityItems.length > 3 && (
            <button
              type="button"
              onClick={onViewNeedsAction}
              className="text-xs text-[#0ea5e9] hover:text-[#0ea5e9]/80 transition-colors flex items-center gap-1"
            >
              View all {priorityItems.length}
              <ChevronRight className="w-3 h-3" />
            </button>
          )}
        </div>

        {priorityItems.length === 0 ? (
          <div className="bg-[#0D0D0D]/50 border border-white/[0.06] rounded-xl p-6 flex flex-col items-center gap-2 text-center">
            <CheckCircle2 className="w-8 h-8 text-emerald-400" />
            <p className="text-sm font-semibold text-white">You're all caught up</p>
            <p className="text-xs text-slate-300">No pending actions right now. Check back when new offers arrive.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {priorityItems.slice(0, 3).map((item, index) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.2 + index * 0.05 }}
                className={`bg-[#0D0D0D]/50 border rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4 ${
                  item.urgent ? "border-red-500/20" : "border-white/[0.06]"
                }`}
              >
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <div className={`w-2 h-2 rounded-full flex-shrink-0 mt-1.5 ${
                    item.urgent ? "bg-red-400 animate-pulse" : "bg-amber-400"
                  }`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{item.campaign}</p>
                    <p className="text-xs text-slate-400 mt-0.5">{item.message}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onHandlePriority(item)}
                  className={`w-full sm:w-auto px-4 py-2 rounded-lg text-sm font-semibold flex-shrink-0 transition-colors whitespace-nowrap ${
                    item.urgent
                      ? "bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30"
                      : "bg-white text-black hover:bg-white/90"
                  }`}
                >
                  {PRIORITY_CTA[item.type] ?? "Take Action →"}
                </button>
              </motion.div>
            ))}
          </div>
        )}
      </motion.div>

      {/* ── Engagement chart ── */}
      <motion.div
        ref={chartSectionRef}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25 }}
      >
        <div className="flex items-baseline justify-between mb-3">
          <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">30-day engagement</h2>
        </div>
        {engagementData.length === 0 ? (
          <div className="bg-[#0D0D0D]/50 border border-white/[0.06] rounded-xl p-6 flex flex-col items-center gap-2 text-center">
            <TrendingUp className="w-8 h-8 text-slate-600" />
            <p className="text-sm font-semibold text-white">No engagement data yet</p>
            <p className="text-xs text-slate-300">Complete your first campaign to start seeing engagement metrics here.</p>
          </div>
        ) : !shouldLoadChart ? (
          <div className="bg-[#0D0D0D]/50 border border-white/[0.06] rounded-xl p-6">
            <p className="text-sm text-slate-300">Engagement chart loads when you reach this section.</p>
          </div>
        ) : (
          <Suspense
            fallback={
              <div className="bg-[#0D0D0D]/50 border border-white/[0.06] rounded-xl p-6">
                <p className="text-sm text-slate-300">Loading engagement chart...</p>
              </div>
            }
          >
            <EngagementChart data={engagementData} defaultMetric="engagements" defaultRange="30d" />
          </Suspense>
        )}
      </motion.div>

    </div>
  );
}
