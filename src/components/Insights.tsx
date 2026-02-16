/**
 * Tactical execution stats only. No cross-campaign benchmarking.
 * Strategic analytics live in DTTracker. Do not add a Benchmarks tab.
 */
import {
  Eye,
  Heart,
  MessageCircle,
  DollarSign,
  CheckCircle2,
  Clock,
} from "lucide-react";
import { motion } from "motion/react";
import { useState, useMemo, useEffect } from "react";
import { formatCurrency, Currency } from "../utils/currency";
import { InsightsOverview } from "./InsightsOverview";

type RangeType = "7d" | "30d" | "90d";

function getCutoffDate(range: RangeType): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  const days = range === "7d" ? 7 : range === "30d" ? 30 : 90;
  d.setDate(d.getDate() - days);
  return d;
}

interface InsightsProps {
  stats: {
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
  posts: Array<{
    id: string;
    campaign: string;
    platform: string;
    postUrl: string;
    datePosted: string;
    views: number;
    likes: number;
    comments: number;
    shares: number;
    status: "pending_scrape" | "verified" | "flagged";
    paymentStatus: "locked" | "unlocked" | "paid";
    amount: number;
    campaignType?: "request" | "sm_panel" | "contest";
  }>;
  engagementData: Array<{
    date: string;
    engagements: number;
    views: number;
    likes: number;
    comments: number;
    shares: number;
  }>;
  currency?: Currency;
}

type TabType = "overview" | "posts" | "earnings";

const insightsPageTitle = () => "My Performance";

export function Insights({
  stats,
  posts,
  engagementData,
  currency,
}: InsightsProps) {
  const [activeTab, setActiveTab] = useState<TabType>("overview");
  const [dateRange, setDateRange] = useState<RangeType>("30d");
  const [postsPage, setPostsPage] = useState(1);
  const [contestFilter, setContestFilter] = useState<
    "all" | "contest" | "sm_panel" | "request"
  >("all");
  const [platformFilter, setPlatformFilter] = useState<string>("all");
  const [paymentFilter, setPaymentFilter] = useState<"all" | "paid" | "unpaid">(
    "all"
  );
  const pageTitle = insightsPageTitle();

  const POSTS_PER_PAGE = 10;

  const cutoff = useMemo(() => getCutoffDate(dateRange), [dateRange]);
  const filteredEngagementData = useMemo(
    () =>
      engagementData.filter(
        (d) => new Date(d.date).getTime() >= cutoff.getTime()
      ),
    [engagementData, cutoff]
  );
  const filteredPosts = useMemo(
    () =>
      posts.filter((p) => {
        if (p.datePosted === "—") return true;
        const t = new Date(p.datePosted).getTime();
        return !Number.isNaN(t) && t >= cutoff.getTime();
      }),
    [posts, cutoff]
  );
  const filteredStats = useMemo(() => {
    const totalViews = filteredPosts.reduce((s, p) => s + p.views, 0);
    const totalEngagements = filteredPosts.reduce(
      (s, p) => s + p.likes + p.comments + p.shares,
      0
    );
    return {
      postsSubmitted: filteredPosts.length,
      postsApproved: filteredPosts.filter((p) => p.paymentStatus !== "locked")
        .length,
      postsPublished: filteredPosts.filter((p) => p.status === "verified")
        .length,
      totalViews,
      totalEngagements,
      avgViewsPerPost: filteredPosts.length
        ? Math.round(totalViews / filteredPosts.length)
        : 0,
      engagementRate:
        totalViews > 0 ? (totalEngagements / totalViews) * 100 : 0,
      earningsUnlocked: stats.earningsUnlocked,
      earningsPending: stats.earningsPending,
    };
  }, [filteredPosts, stats.earningsUnlocked, stats.earningsPending]);

  const postsAfterFilters = useMemo(() => {
    let list = filteredPosts;
    if (contestFilter !== "all") {
      list = list.filter((p) => p.campaignType === contestFilter);
    }
    if (platformFilter !== "all") {
      list = list.filter(
        (p) => p.platform.toLowerCase() === platformFilter.toLowerCase()
      );
    }
    if (paymentFilter === "paid") {
      list = list.filter((p) => p.paymentStatus === "paid");
    } else if (paymentFilter === "unpaid") {
      list = list.filter((p) => p.paymentStatus !== "paid");
    }
    return list;
  }, [filteredPosts, contestFilter, platformFilter, paymentFilter]);

  const totalPages = Math.max(
    1,
    Math.ceil(postsAfterFilters.length / POSTS_PER_PAGE)
  );
  const safePage = Math.min(postsPage, totalPages);
  const paginatedPosts = useMemo(
    () =>
      postsAfterFilters.slice(
        (safePage - 1) * POSTS_PER_PAGE,
        safePage * POSTS_PER_PAGE
      ),
    [postsAfterFilters, safePage]
  );

  useEffect(() => {
    setPostsPage(1);
  }, [contestFilter, platformFilter, paymentFilter]);

  useEffect(() => {
    if (activeTab !== "posts") setPostsPage(1);
  }, [activeTab]);

  const platformsInPosts = useMemo(
    () =>
      [...new Set(filteredPosts.map((p) => p.platform))].sort((a, b) =>
        a.localeCompare(b)
      ),
    [filteredPosts]
  );

  const getPlatformBadge = (platform: string) => {
    const colors =
      {
        tiktok: "bg-pink-500/10 text-pink-400 border-pink-500/20",
        instagram: "bg-purple-500/10 text-purple-400 border-purple-500/20",
        youtube: "bg-red-500/10 text-red-400 border-red-500/20",
      }[platform.toLowerCase()] ||
      "bg-slate-500/10 text-slate-400 border-slate-500/20";

    return (
      <span
        className={`px-2 py-0.5 rounded-md text-xs font-medium border ${colors}`}
      >
        {platform}
      </span>
    );
  };

  const getStatusBadge = (status: string) => {
    const styles =
      {
        pending_scrape: "bg-amber-500/10 text-amber-400 border-amber-500/20",
        verified: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
        flagged: "bg-red-500/10 text-red-400 border-red-500/20",
      }[status] || "bg-slate-500/10 text-slate-400 border-slate-500/20";

    return (
      <span
        className={`px-2 py-0.5 rounded-md text-xs font-medium border ${styles}`}
      >
        {status.replace("_", " ")}
      </span>
    );
  };

  const getPaymentBadge = (paymentStatus: string) => {
    const styles =
      {
        locked: "bg-slate-500/10 text-slate-400 border-slate-500/20",
        unlocked: "bg-[#0ea5e9]/10 text-[#0ea5e9] border-[#0ea5e9]/20",
        paid: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
      }[paymentStatus] || "bg-slate-500/10 text-slate-400 border-slate-500/20";

    return (
      <span
        className={`px-2 py-0.5 rounded-md text-xs font-medium border ${styles}`}
      >
        {paymentStatus}
      </span>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <h1 className="text-2xl font-bold text-white">{pageTitle}</h1>
        <div className="flex items-center gap-1 bg-white/[0.03] border border-white/[0.06] rounded-lg p-1">
          {(["7d", "30d", "90d"] as RangeType[]).map((r) => (
            <button
              key={r}
              onClick={() => setDateRange(r)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                dateRange === r
                  ? "bg-white/[0.08] text-white"
                  : "text-slate-500 hover:text-slate-300"
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 mb-6 border-b border-white/[0.06] pb-px">
        <button
          onClick={() => setActiveTab("overview")}
          className={`px-4 py-2.5 text-sm font-medium transition-colors relative ${
            activeTab === "overview"
              ? "text-white"
              : "text-slate-400 hover:text-slate-300"
          }`}
        >
          Overview
          {activeTab === "overview" && (
            <motion.div
              layoutId="insightsTab"
              className="absolute bottom-0 left-0 right-0 h-0.5 bg-white"
            />
          )}
        </button>
        <button
          onClick={() => setActiveTab("posts")}
          className={`px-4 py-2.5 text-sm font-medium transition-colors relative ${
            activeTab === "posts"
              ? "text-white"
              : "text-slate-400 hover:text-slate-300"
          }`}
        >
          Posts
          {activeTab === "posts" && (
            <motion.div
              layoutId="insightsTab"
              className="absolute bottom-0 left-0 right-0 h-0.5 bg-white"
            />
          )}
        </button>
        <button
          onClick={() => setActiveTab("earnings")}
          className={`px-4 py-2.5 text-sm font-medium transition-colors relative ${
            activeTab === "earnings"
              ? "text-white"
              : "text-slate-400 hover:text-slate-300"
          }`}
        >
          Earnings
          {activeTab === "earnings" && (
            <motion.div
              layoutId="insightsTab"
              className="absolute bottom-0 left-0 right-0 h-0.5 bg-white"
            />
          )}
        </button>
      </div>

      {/* Overview Tab */}
      {activeTab === "overview" && (
        <InsightsOverview
          metrics={filteredStats}
          engagementData={filteredEngagementData}
          defaultRange={dateRange}
          secondaryInsights={{
            completionRate: 85,
            avgTimeToPost: 4,
            verificationSuccessRate: 92,
          }}
          currency={currency}
        />
      )}

      {/* Posts Tab */}
      {activeTab === "posts" && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider mr-1">Type</span>
            <div className="flex flex-wrap gap-1.5">
              {(["all", "contest", "sm_panel", "request"] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => setContestFilter(v)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                    contestFilter === v
                      ? "bg-white/[0.08] text-white"
                      : "text-slate-500 hover:text-slate-300 bg-white/[0.03]"
                  }`}
                >
                  {v === "all" ? "All" : v === "sm_panel" ? "SM Panel" : v === "contest" ? "Contest" : "Request"}
                </button>
              ))}
            </div>
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider ml-2 sm:ml-4 mr-1">Platform</span>
            <select
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value)}
              className="bg-white/[0.05] border border-white/[0.08] rounded-lg px-2.5 py-1.5 text-xs text-white focus:ring-2 focus:ring-white/20"
            >
              <option value="all">All</option>
              {platformsInPosts.map((pl) => (
                <option key={pl} value={pl.toLowerCase()}>
                  {pl}
                </option>
              ))}
            </select>
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider ml-2 sm:ml-4 mr-1">Payment</span>
            <div className="flex flex-wrap gap-1.5">
              {(["all", "paid", "unpaid"] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => setPaymentFilter(v)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                    paymentFilter === v
                      ? "bg-white/[0.08] text-white"
                      : "text-slate-500 hover:text-slate-300 bg-white/[0.03]"
                  }`}
                >
                  {v === "all" ? "All" : v === "paid" ? "Paid" : "Unpaid"}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {postsAfterFilters.length === 0 ? (
              <div className="col-span-2 md:col-span-3 bg-[#0D0D0D]/50 border border-white/[0.06] rounded-xl p-12 text-center">
                <Eye className="w-12 h-12 text-slate-600 mx-auto mb-4" />
                <p className="text-sm text-slate-400">No posts yet</p>
              </div>
            ) : (
              paginatedPosts.map((post, index) => (
                <motion.div
                  key={post.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.03 }}
                  className="bg-[#0D0D0D]/50 border border-white/[0.06] rounded-xl p-5"
                >
                  <div className="flex items-start justify-between gap-4 mb-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="text-sm font-semibold text-white truncate">
                          {post.campaign}
                        </h3>
                        {getPlatformBadge(post.platform)}
                        {getStatusBadge(post.status)}
                      </div>
                      <div className="flex items-center gap-3 text-xs text-slate-500">
                        <span>{post.datePosted}</span>
                        {post.postUrl && post.postUrl !== "#" ? (
                          <a
                            href={post.postUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#0ea5e9] hover:underline"
                          >
                            View post →
                          </a>
                        ) : null}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-bold text-white mb-1">
                        {formatCurrency(post.amount, currency)}
                      </div>
                      {getPaymentBadge(post.paymentStatus)}
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-4 pt-4 border-t border-white/[0.06]">
                    <div>
                      <div className="text-xs text-slate-500 mb-1">Views</div>
                      <div className="text-sm font-semibold text-white">
                        {post.views.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500 mb-1">Likes</div>
                      <div className="text-sm font-semibold text-white">
                        {post.likes.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500 mb-1">Comments</div>
                      <div className="text-sm font-semibold text-white">
                        {post.comments.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500 mb-1">Shares</div>
                      <div className="text-sm font-semibold text-white">
                        {post.shares.toLocaleString()}
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))
            )}
          </div>

          {/* Pagination */}
          {postsAfterFilters.length > POSTS_PER_PAGE && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.06]">
              <p className="text-sm text-slate-400">
                Page {safePage} of {totalPages}
                <span className="ml-2 text-slate-500">
                  ({(safePage - 1) * POSTS_PER_PAGE + 1}–
                  {Math.min(safePage * POSTS_PER_PAGE, postsAfterFilters.length)} of {postsAfterFilters.length} posts)
                </span>
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPostsPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  className="px-3 py-1.5 rounded-lg text-sm font-medium bg-white/[0.05] border border-white/[0.08] text-slate-300 hover:bg-white/[0.08] disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => setPostsPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                  className="px-3 py-1.5 rounded-lg text-sm font-medium bg-white/[0.05] border border-white/[0.08] text-slate-300 hover:bg-white/[0.08] disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Earnings Tab */}
      {activeTab === "earnings" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[#0D0D0D]/50 border border-white/[0.06] rounded-xl p-6">
              <div className="flex items-center gap-2 mb-4">
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                <h3 className="text-sm font-semibold text-white">
                  Unlocked Earnings
                </h3>
              </div>
              <div className="text-4xl font-bold text-emerald-400 mb-2">
                {formatCurrency(filteredStats.earningsUnlocked, currency)}
              </div>
              <p className="text-xs text-slate-500">Ready to withdraw</p>
            </div>

            <div className="bg-[#0D0D0D]/50 border border-white/[0.06] rounded-xl p-6">
              <div className="flex items-center gap-2 mb-4">
                <Clock className="w-5 h-5 text-amber-400" />
                <h3 className="text-sm font-semibold text-white">
                  Pending Verification
                </h3>
              </div>
              <div className="text-4xl font-bold text-amber-400 mb-2">
                {formatCurrency(filteredStats.earningsPending, currency)}
              </div>
              <p className="text-xs text-slate-500">
                Awaiting post verification
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
