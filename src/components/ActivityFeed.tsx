import {
  Bell,
  Briefcase,
  DollarSign,
  CheckCircle2,
  Clock,
  Upload,
  Eye,
  Trophy,
  XCircle,
  ArrowUpRight,
  Send,
  FileCheck,
} from "lucide-react";
import { motion } from "motion/react";
import { useState, useEffect, useCallback } from "react";
import { supabase } from "../utils/supabase/client";
import { Skeleton } from "./ui/skeleton";
import { debugRenderEvent, useRenderDebug } from "../utils/render-debug";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export type ActivityType =
  | "offer"
  | "accepted"
  | "uploaded"
  | "in_review"
  | "approved"
  | "revision"
  | "submitted"
  | "completed"
  | "payout"
  | "earning"
  | "contest_entry"
  | "contest_selected"
  | "contest_rejected"
  | "cancelled"
  | "other";

export interface ActivityItem {
  id: string;
  type: ActivityType;
  label: string;
  description?: string;
  date: string;
  dateISO: string;
  campaignId?: string;
  isNew?: boolean;
}

type FilterCategory = "all" | "offers" | "campaigns" | "contests" | "earnings";

const FILTER_TABS: { key: FilterCategory; label: string }[] = [
  { key: "all", label: "All" },
  { key: "offers", label: "Offers" },
  { key: "campaigns", label: "Campaigns" },
  { key: "contests", label: "Contests" },
  { key: "earnings", label: "Earnings" },
];

function matchesFilter(type: ActivityType, filter: FilterCategory): boolean {
  if (filter === "all") return true;
  if (filter === "offers") return type === "offer";
  if (filter === "campaigns")
    return ["accepted", "uploaded", "in_review", "submitted", "approved", "revision", "completed", "cancelled"].includes(type);
  if (filter === "contests")
    return ["contest_entry", "contest_selected", "contest_rejected"].includes(type);
  if (filter === "earnings") return ["payout", "earning"].includes(type);
  return true;
}

/** Get a Tailwind border-left color class matching the activity type */
function getAccentBorderColor(type: ActivityType): string {
  switch (type) {
    case "offer": return "border-l-blue-400";
    case "accepted":
    case "approved":
    case "completed":
    case "earning": return "border-l-emerald-400";
    case "uploaded": return "border-l-violet-400";
    case "in_review": return "border-l-amber-400";
    case "submitted": return "border-l-cyan-400";
    case "revision": return "border-l-orange-400";
    case "payout": return "border-l-green-400";
    case "contest_entry": return "border-l-purple-400";
    case "contest_selected": return "border-l-amber-400";
    case "contest_rejected":
    case "cancelled": return "border-l-red-400";
    default: return "border-l-slate-600";
  }
}

interface ActivityFeedProps {
  userId: string;
  /** "page" = full-page layout with title; "dropdown" = compact list only for popover */
  variant?: "page" | "dropdown";
  /** Navigate to a campaign by ID (page variant only) */
  onNavigateToCampaign?: (campaignId: string) => void;
  /** Clear all notifications (page variant only) */
  onClearAll?: () => void;
}

/* ------------------------------------------------------------------ */
/*  Icon + color mapping                                               */
/* ------------------------------------------------------------------ */

function getTypeConfig(type: ActivityType) {
  switch (type) {
    case "offer":
      return { icon: Briefcase, color: "text-blue-400", bg: "bg-blue-500/10" };
    case "accepted":
      return {
        icon: CheckCircle2,
        color: "text-emerald-400",
        bg: "bg-emerald-500/10",
      };
    case "uploaded":
      return { icon: Upload, color: "text-violet-400", bg: "bg-violet-500/10" };
    case "in_review":
      return { icon: Eye, color: "text-amber-400", bg: "bg-amber-500/10" };
    case "submitted":
      return { icon: Send, color: "text-cyan-400", bg: "bg-cyan-500/10" };
    case "approved":
      return {
        icon: FileCheck,
        color: "text-emerald-400",
        bg: "bg-emerald-500/10",
      };
    case "revision":
      return { icon: Clock, color: "text-orange-400", bg: "bg-orange-500/10" };
    case "completed":
    case "earning":
      return {
        icon: DollarSign,
        color: "text-emerald-400",
        bg: "bg-emerald-500/10",
      };
    case "payout":
      return {
        icon: ArrowUpRight,
        color: "text-green-400",
        bg: "bg-green-500/10",
      };
    case "contest_entry":
      return { icon: Trophy, color: "text-purple-400", bg: "bg-purple-500/10" };
    case "contest_selected":
      return { icon: Trophy, color: "text-amber-400", bg: "bg-amber-500/10" };
    case "contest_rejected":
      return { icon: XCircle, color: "text-red-400", bg: "bg-red-500/10" };
    case "cancelled":
      return { icon: XCircle, color: "text-red-400", bg: "bg-red-500/10" };
    default:
      return { icon: Bell, color: "text-slate-400", bg: "bg-white/[0.06]" };
  }
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function relativeTime(dateISO: string): string {
  const now = Date.now();
  const then = new Date(dateISO).getTime();
  const diffMs = now - then;
  const mins = Math.floor(diffMs / 60_000);
  const hrs = Math.floor(diffMs / 3_600_000);
  const days = Math.floor(diffMs / 86_400_000);

  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  if (hrs < 24) return `${hrs}h ago`;
  if (days < 7) return `${days}d ago`;
  return new Date(dateISO).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** Group items into Today / Yesterday / This Week / Earlier */
function groupByTime(items: ActivityItem[]) {
  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();
  const startOfYesterday = startOfToday - 86_400_000;
  const startOfWeek = startOfToday - 6 * 86_400_000;

  const groups: { label: string; items: ActivityItem[] }[] = [
    { label: "Today", items: [] },
    { label: "Yesterday", items: [] },
    { label: "This Week", items: [] },
    { label: "Earlier", items: [] },
  ];

  for (const item of items) {
    const t = new Date(item.dateISO).getTime();
    if (t >= startOfToday) groups[0].items.push(item);
    else if (t >= startOfYesterday) groups[1].items.push(item);
    else if (t >= startOfWeek) groups[2].items.push(item);
    else groups[3].items.push(item);
  }

  return groups.filter((g) => g.items.length > 0);
}

/* ------------------------------------------------------------------ */
/*  Read state (localStorage)                                          */
/* ------------------------------------------------------------------ */

const READ_KEY = "activity_last_read";
const CLEARED_KEY = "activity_cleared_at";
const UNREAD_FOCUS_REVALIDATE_MS = 5 * 60_000;

type UnreadCacheEntry = {
  lastRead: string;
  checkedAt: number;
  hasUnread: boolean;
  inflight?: Promise<boolean>;
};

const unreadCache = new Map<string, UnreadCacheEntry>();

function getLastRead(userId: string): string {
  try {
    return (
      localStorage.getItem(`${READ_KEY}_${userId}`) ??
      "1970-01-01T00:00:00.000Z"
    );
  } catch {
    return "1970-01-01T00:00:00.000Z";
  }
}

function markAsRead(userId: string) {
  try {
    localStorage.setItem(`${READ_KEY}_${userId}`, new Date().toISOString());
  } catch {
    /* ignore */
  }
}

function getClearedAt(userId: string): string {
  try {
    return (
      localStorage.getItem(`${CLEARED_KEY}_${userId}`) ??
      "1970-01-01T00:00:00.000Z"
    );
  } catch {
    return "1970-01-01T00:00:00.000Z";
  }
}

/** Clear all visible notifications by saving the current timestamp */
export function clearAllActivities(userId: string) {
  try {
    const now = new Date().toISOString();
    localStorage.setItem(`${CLEARED_KEY}_${userId}`, now);
    localStorage.setItem(`${READ_KEY}_${userId}`, now);
    // Dispatch storage event so other components (UnreadDot) react
    window.dispatchEvent(
      new StorageEvent("storage", { key: `${CLEARED_KEY}_${userId}` }),
    );
    window.dispatchEvent(
      new StorageEvent("storage", { key: `${READ_KEY}_${userId}` }),
    );
  } catch {
    /* ignore */
  }
}

/* ------------------------------------------------------------------ */
/*  Map a creator_campaign status → ActivityItem                       */
/* ------------------------------------------------------------------ */

function ccStatusToActivity(
  row: any,
  campaignTitle: string,
): { type: ActivityType; label: string; description?: string } | null {
  const status = row.status as string;
  switch (status) {
    case "offered":
      return {
        type: "offer",
        label: `New offer – ${campaignTitle}`,
        description: "You received a new campaign offer",
      };
    case "accepted":
      return {
        type: "accepted",
        label: `Offer accepted – ${campaignTitle}`,
        description: "You accepted this campaign",
      };
    case "upload_required":
    case "uploaded":
      return {
        type: "uploaded",
        label: `Content uploaded – ${campaignTitle}`,
        description: "Your content has been submitted for review",
      };
    case "in_review":
      return {
        type: "in_review",
        label: `Under review – ${campaignTitle}`,
        description: "Your content is being reviewed",
      };
    case "needs_revision":
      return {
        type: "revision",
        label: `Revision needed – ${campaignTitle}`,
        description: row.last_feedback
          ? `Feedback: ${row.last_feedback}`
          : "Changes have been requested on your content",
      };
    case "approved":
    case "ready_to_post":
      return {
        type: "approved",
        label: `Content approved – ${campaignTitle}`,
        description: "Your content has been approved",
      };
    case "posted_submitted":
      return {
        type: "submitted",
        label: `Post submitted – ${campaignTitle}`,
        description: "Your post is being verified",
      };
    case "posted_verified":
    case "paid":
      return {
        type: "completed",
        label: `Campaign completed – ${campaignTitle}`,
        description:
          status === "paid"
            ? "Payment has been processed"
            : "Your post has been verified",
      };
    case "cancelled":
    case "failed":
      return {
        type: "cancelled",
        label: `Campaign cancelled – ${campaignTitle}`,
        description: "This campaign has been cancelled",
      };
    default:
      return null;
  }
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export function ActivityFeed({ userId, variant = "page", onNavigateToCampaign, onClearAll }: ActivityFeedProps) {
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastRead, setLastRead] = useState(() => getLastRead(userId));
  const [clearedAt, setClearedAt] = useState(() => getClearedAt(userId));
  const [activeFilter, setActiveFilter] = useState<FilterCategory>("all");
  const isDropdown = variant === "dropdown";

  useRenderDebug("ActivityFeed", {
    userId,
    variant,
    loading,
    itemsCount: items.length,
    activeFilter,
  });

  const handleClearAll = useCallback(() => {
    clearAllActivities(userId);
    setClearedAt(new Date().toISOString());
    setLastRead(new Date().toISOString());
  }, [userId]);


  /* --- data loader ------------------------------------------------ */
  const loadActivities = useCallback(async () => {
    try {
      const activities: ActivityItem[] = [];

      // 1. Look up wallet for this user
      const { data: creator } = await supabase
        .from("creators")
        .select("wallet_id")
        .eq("creator_id", userId)
        .maybeSingle();
      const walletId = creator?.wallet_id as string | undefined;

      // 2. Creator campaign statuses
      const { data: ccRows } = await supabase
        .from("creator_campaigns")
        .select(
          "id,status,campaign_id,offer_date,updated_at,last_feedback,campaign:campaigns(title)",
        )
        .eq("creator_id", userId)
        .order("updated_at", { ascending: false })
        .limit(30);

      // Track campaignIds that already have a "completed" entry so we can
      // deduplicate against wallet_ledger earnings below.
      const completedCampaignIds = new Set<string>();

      for (const row of ccRows ?? []) {
        const c = Array.isArray((row as any).campaign)
          ? (row as any).campaign[0]
          : (row as any).campaign;
        const title = c?.title ?? "Campaign";
        const date = (row as any).updated_at ?? (row as any).offer_date;
        if (!date) continue;

        const dateISO =
          typeof date === "string" ? date : new Date(date).toISOString();

        const mapped = ccStatusToActivity(row, title);
        if (!mapped) continue;

        if (mapped.type === "completed") {
          completedCampaignIds.add((row as any).campaign_id);
        }

        activities.push({
          id: `cc-${(row as any).status}-${(row as any).id}`,
          ...mapped,
          date: formatDate(dateISO),
          dateISO,
          campaignId: (row as any).campaign_id,
        });
      }

      // 3. Contest entries
      const { data: contestRows } = await supabase
        .from("contest_entries")
        .select(
          "id,status,created_at,updated_at,campaign:campaigns(title,campaign_id)",
        )
        .eq("creator_id", userId)
        .order("updated_at", { ascending: false })
        .limit(20);

      for (const entry of contestRows ?? []) {
        const c = Array.isArray((entry as any).campaign)
          ? (entry as any).campaign[0]
          : (entry as any).campaign;
        const title = c?.title ?? "Contest";
        const date = (entry as any).updated_at ?? (entry as any).created_at;
        if (!date) continue;

        const dateISO =
          typeof date === "string" ? date : new Date(date).toISOString();
        const status = (entry as any).status as string;

        let type: ActivityType = "contest_entry";
        let label = `Contest entry submitted – ${title}`;
        let description = "Your entry is pending review";

        if (status === "selected") {
          type = "contest_selected";
          label = `Contest winner – ${title}`;
          description = "Congratulations! You were selected as a winner";
        } else if (status === "rejected") {
          type = "contest_rejected";
          label = `Entry not selected – ${title}`;
          description = "Your entry was not selected this time";
        }

        activities.push({
          id: `contest-${(entry as any).id}`,
          type,
          label,
          description,
          date: formatDate(dateISO),
          dateISO,
          campaignId: c?.campaign_id,
        });
      }

      // 4. Wallet ledger (payouts & earnings not already covered)
      if (walletId) {
        const { data: ledgerRows } = await supabase
          .from("wallet_ledger")
          .select(
            "ledger_id,type,amount,created_at,status,creator_campaign_id,cc:creator_campaigns(campaign_id,campaign:campaigns(title))",
          )
          .eq("wallet_id", walletId)
          .order("created_at", { ascending: false })
          .limit(20);

        for (const l of ledgerRows ?? []) {
          const cc = (l as any).cc;
          const campaignTitle = cc?.campaign?.title;
          const campaignId = cc?.campaign_id as string | undefined;
          const date = (l as any).created_at;
          if (!date) continue;

          const dateISO =
            typeof date === "string" ? date : new Date(date).toISOString();

          if ((l as any).type === "withdrawal") {
            const amount = Number((l as any).amount) || 0;
            activities.push({
              id: `ledger-${(l as any).ledger_id}`,
              type: "payout",
              label: `Payout ${(l as any).status === "completed" ? "sent" : "processing"}`,
              description: amount
                ? `₦${Math.abs(amount).toLocaleString()} withdrawal`
                : undefined,
              date: formatDate(dateISO),
              dateISO,
            });
          } else if ((l as any).type === "campaign_earning" && campaignTitle) {
            // Skip if we already have a "completed" entry for this campaign
            if (campaignId && completedCampaignIds.has(campaignId)) continue;

            const amount = Number((l as any).amount) || 0;
            activities.push({
              id: `ledger-earn-${(l as any).ledger_id}`,
              type: "earning",
              label: `Earned from ${campaignTitle}`,
              description: amount
                ? `₦${Math.abs(amount).toLocaleString()} added to wallet`
                : undefined,
              date: formatDate(dateISO),
              dateISO,
              campaignId,
            });
          }
        }
      }

      // Sort newest first and cap at 30
      activities.sort((a, b) => (b.dateISO > a.dateISO ? 1 : -1));
      return activities.slice(0, 30);
    } catch {
      return [];
    }
  }, [userId]);

  /* --- initial load + realtime ------------------------------------ */
  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      setLoading(true);
      const data = await loadActivities();
      if (!cancelled) {
        setItems(data);
        setLoading(false);
      }
    };

    init();

    // Realtime: re-fetch on any change to the user's data
    const channel = supabase
      .channel(`activity-feed-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "creator_campaigns",
          filter: `creator_id=eq.${userId}`,
        },
        () => {
          if (!cancelled) loadActivities().then((d) => setItems(d));
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "contest_entries",
          filter: `creator_id=eq.${userId}`,
        },
        () => {
          if (!cancelled) loadActivities().then((d) => setItems(d));
        },
      )
      .subscribe();

    return () => {
      cancelled = true;
      channel.unsubscribe();
    };
  }, [userId, loadActivities]);

  /* --- mark as read when dropdown/page is opened ------------------ */
  useEffect(() => {
    if (items.length > 0) {
      // Small delay so user can see the "new" dots briefly
      const timer = setTimeout(() => {
        markAsRead(userId);
        setLastRead(new Date().toISOString());
      }, isDropdown ? 1500 : 2000);
      return () => clearTimeout(timer);
    }
  }, [isDropdown, items, userId]);

  /* --- listen for external clear (e.g. from App.tsx header) ------- */
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === `${CLEARED_KEY}_${userId}`) {
        setClearedAt(getClearedAt(userId));
        setLastRead(new Date().toISOString());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [userId]);

  /* --- filter cleared items & tag as new/unread -------------------- */
  const visibleItems = items.filter((item) => item.dateISO > clearedAt);

  const taggedItems = visibleItems.map((item) => ({
    ...item,
    isNew: item.dateISO > lastRead,
  }));

  const unreadCount = taggedItems.filter((i) => i.isNew).length;

  /* ================================================================ */
  /*  Render: loading                                                  */
  /* ================================================================ */

  if (loading) {
    if (isDropdown) {
      return (
        <div className="space-y-2 p-1">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-14 rounded-lg bg-white/[0.06]" />
          ))}
        </div>
      );
    }
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <h1 className="text-2xl font-bold text-white mb-4">Activity</h1>
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-16 rounded-xl bg-white/[0.06]" />
          ))}
        </div>
      </div>
    );
  }

  /* ================================================================ */
  /*  Render: dropdown variant                                         */
  /* ================================================================ */

  if (isDropdown) {
    const recentItems = taggedItems.slice(0, 5);

    return (
      <>
        {recentItems.length === 0 ? (
          <div className="py-8 text-center">
            <div className="w-10 h-10 rounded-xl bg-white/[0.03] flex items-center justify-center mx-auto mb-3">
              <Bell className="w-5 h-5 text-slate-600" />
            </div>
            <p className="text-sm text-slate-500">No activity yet</p>
            <p className="text-xs text-slate-600 mt-1">
              Your campaign updates will appear here
            </p>
          </div>
        ) : (
          <div className="space-y-0.5">
            {recentItems.map((item) => {
              const { icon: Icon, color, bg } = getTypeConfig(item.type);
              return (
                <div
                  key={item.id}
                  className={`flex items-start gap-2.5 py-2.5 px-2 rounded-lg transition-colors hover:bg-white/[0.04] ${
                    item.isNew ? "bg-white/[0.02]" : ""
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg ${bg} flex items-center justify-center flex-shrink-0 mt-0.5`}
                  >
                    <Icon className={`w-4 h-4 ${color}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs font-medium text-white truncate">
                        {item.label}
                      </p>
                      {item.isNew && (
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-400 flex-shrink-0" />
                      )}
                    </div>
                    {item.description && (
                      <p className="text-[10px] text-slate-500 truncate mt-0.5">
                        {item.description}
                      </p>
                    )}
                    <p className="text-[10px] text-slate-600 mt-0.5">
                      {relativeTime(item.dateISO)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </>
    );
  }

  /* ================================================================ */
  /*  Render: full page variant                                        */
  /* ================================================================ */

  const filteredItems = activeFilter === "all"
    ? taggedItems
    : taggedItems.filter((item) => matchesFilter(item.type, activeFilter));
  const groups = groupByTime(filteredItems);

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-white">Activity</h1>
          {unreadCount > 0 && (
            <span className="text-xs font-medium text-blue-400 bg-blue-500/10 px-2.5 py-1 rounded-full">
              {unreadCount} new
            </span>
          )}
        </div>
        {taggedItems.length > 0 && (
          <button
            type="button"
            onClick={() => {
              if (onClearAll) onClearAll();
              handleClearAll();
            }}
            className="text-xs font-medium text-slate-500 hover:text-white transition-colors"
          >
            Clear all
          </button>
        )}
      </div>
      <p className="text-sm text-slate-400 mb-4">
        Your campaign updates, contest results, and earnings.
      </p>

      {/* Filter tabs */}
      <div className="flex gap-2 mb-5 overflow-x-auto scrollbar-hide pb-1">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveFilter(tab.key)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
              activeFilter === tab.key
                ? "bg-white text-black"
                : "bg-white/[0.06] text-slate-400 hover:bg-white/[0.1] hover:text-white"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filteredItems.length === 0 ? (
        <div className="py-16 text-center">
          <div className="w-14 h-14 rounded-2xl bg-white/[0.03] flex items-center justify-center mx-auto mb-4">
            <Bell className="w-7 h-7 text-slate-600" />
          </div>
          <p className="text-sm text-slate-500 font-medium">
            {activeFilter === "all" ? "No activity yet" : "No activity in this category"}
          </p>
          <p className="text-xs text-slate-600 mt-1">
            {activeFilter === "all"
              ? "When you receive offers or complete campaigns, updates will show here."
              : "Try switching to a different filter."}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {groups.map((group) => (
            <div key={group.label}>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                {group.label}
              </p>
              <div className="space-y-2">
                {group.items.map((item, index) => {
                  const { icon: Icon, color, bg } = getTypeConfig(item.type);
                  const isTappable = !!(item.campaignId && onNavigateToCampaign);
                  return (
                    <motion.div
                      key={item.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.02 }}
                      onClick={isTappable ? () => onNavigateToCampaign!(item.campaignId!) : undefined}
                      className={`flex items-start gap-3 p-4 rounded-xl border-l-[3px] border border-l-current transition-colors ${
                        getAccentBorderColor(item.type)
                      } ${
                        item.isNew
                          ? "bg-white/[0.03] border-y-white/[0.08] border-r-white/[0.08]"
                          : "bg-[#0D0D0D]/50 border-y-white/[0.06] border-r-white/[0.06]"
                      } ${isTappable ? "cursor-pointer hover:bg-white/[0.05]" : ""}`}
                    >
                      <div
                        className={`w-10 h-10 rounded-lg ${bg} flex items-center justify-center flex-shrink-0`}
                      >
                        <Icon className={`w-5 h-5 ${color}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-white truncate">
                            {item.label}
                          </p>
                          {item.isNew && (
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-400 flex-shrink-0" />
                          )}
                        </div>
                        {item.description && (
                          <p className="text-xs text-slate-500 mt-0.5">
                            {item.description}
                          </p>
                        )}
                        <p className="text-xs text-slate-600 mt-1">
                          {relativeTime(item.dateISO)}
                        </p>
                      </div>
                      {isTappable && (
                        <ArrowUpRight className="w-4 h-4 text-slate-600 flex-shrink-0 mt-1" />
                      )}
                    </motion.div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Unread badge dot (for the bell icon in the navbar)                 */
/* ------------------------------------------------------------------ */

export function UnreadDot({ userId }: { userId: string }) {
  const [hasUnread, setHasUnread] = useState(false);

  useRenderDebug("UnreadDot", {
    userId,
    hasUnread,
  });

  useEffect(() => {
    let cancelled = false;

    const fetchHasUnread = async (lastRead: string): Promise<boolean> => {
      const { data: campaignRows, error: campaignError } = await supabase
        .from("creator_campaigns")
        .select("id")
        .eq("creator_id", userId)
        .gt("updated_at", lastRead)
        .limit(1);

      if (campaignError) throw campaignError;
      if ((campaignRows?.length ?? 0) > 0) return true;

      const { data: contestRows, error: contestError } = await supabase
        .from("contest_entries")
        .select("id")
        .eq("creator_id", userId)
        .gt("updated_at", lastRead)
        .limit(1);

      if (contestError) throw contestError;
      return (contestRows?.length ?? 0) > 0;
    };

    const check = async (force = false) => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        return;
      }
      const lastRead = getLastRead(userId);
      const now = Date.now();
      const cached = unreadCache.get(userId);

      if (
        cached &&
        cached.lastRead === lastRead &&
        (!force || now - cached.checkedAt < UNREAD_FOCUS_REVALIDATE_MS)
      ) {
        if (!cancelled) setHasUnread(cached.hasUnread);
        return;
      }

      if (cached?.inflight) {
        const result = await cached.inflight.catch(() => false);
        if (!cancelled) setHasUnread(result);
        return;
      }

      const inflight = fetchHasUnread(lastRead)
        .then((result) => {
          debugRenderEvent("UnreadDot fetch result", {
            userId,
            hasUnread: result,
            lastRead,
          });
          unreadCache.set(userId, {
            lastRead,
            checkedAt: Date.now(),
            hasUnread: result,
          });
          return result;
        })
        .catch(() => {
          const previous = unreadCache.get(userId);
          return previous?.hasUnread ?? false;
        });

      unreadCache.set(userId, {
        lastRead,
        checkedAt: now,
        hasUnread: cached?.hasUnread ?? false,
        inflight,
      });

      const result = await inflight;
      if (!cancelled) setHasUnread(result);
    };

    void check(false);

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        debugRenderEvent("UnreadDot visibility recheck", { userId });
        void check(true);
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    // Also listen for realtime changes
    const channel = supabase
      .channel(`unread-dot-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "creator_campaigns",
          filter: `creator_id=eq.${userId}`,
        },
        () => {
          debugRenderEvent("UnreadDot realtime campaign change", { userId });
          unreadCache.set(userId, {
            lastRead: getLastRead(userId),
            checkedAt: Date.now(),
            hasUnread: true,
          });
          if (!cancelled) setHasUnread(true);
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "contest_entries",
          filter: `creator_id=eq.${userId}`,
        },
        () => {
          debugRenderEvent("UnreadDot realtime contest change", { userId });
          unreadCache.set(userId, {
            lastRead: getLastRead(userId),
            checkedAt: Date.now(),
            hasUnread: true,
          });
          if (!cancelled) setHasUnread(true);
        },
      )
      .subscribe();

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibilityChange);
      channel.unsubscribe();
    };
  }, [userId]);

  // Listen for localStorage changes (when ActivityFeed marks as read)
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (
        e.key === `${READ_KEY}_${userId}` ||
        e.key === `${CLEARED_KEY}_${userId}`
      ) {
        unreadCache.set(userId, {
          lastRead: getLastRead(userId),
          checkedAt: Date.now(),
          hasUnread: false,
        });
        setHasUnread(false);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [userId]);

  if (!hasUnread) return null;

  return (
    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-blue-400 ring-2 ring-black" />
  );
}
