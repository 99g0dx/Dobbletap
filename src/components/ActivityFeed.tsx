import { Bell, Briefcase, DollarSign, CheckCircle2, Clock } from "lucide-react";
import { motion } from "motion/react";
import { useState, useEffect } from "react";
import { supabase } from "../utils/supabase/client";
import { Skeleton } from "./ui/skeleton";

export interface ActivityItem {
  id: string;
  type: "offer" | "approved" | "revision" | "payout" | "earning" | "other";
  label: string;
  date: string;
  dateISO: string;
}

interface ActivityFeedProps {
  userId: string;
  /** "page" = full-page layout with title; "dropdown" = compact list only for popover */
  variant?: "page" | "dropdown";
}

function getTypeIcon(type: ActivityItem["type"]) {
  switch (type) {
    case "offer":
      return Briefcase;
    case "approved":
      return CheckCircle2;
    case "revision":
      return Clock;
    case "payout":
    case "earning":
      return DollarSign;
    default:
      return Bell;
  }
}

export function ActivityFeed({
  userId,
  variant = "page",
}: ActivityFeedProps) {
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const isDropdown = variant === "dropdown";

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      try {
        const activities: ActivityItem[] = [];

        const { data: creator } = await supabase
          .from("creators")
          .select("wallet_id")
          .eq("creator_id", userId)
          .maybeSingle();
        const walletId = creator?.wallet_id as string | undefined;

        const { data: ccRows } = await supabase
          .from("creator_campaigns")
          .select("id,status,offer_date,updated_at,campaign:campaigns(title)")
          .eq("creator_id", userId)
          .order("updated_at", { ascending: false })
          .limit(20);

        for (const row of ccRows ?? []) {
          const c = Array.isArray((row as any).campaign)
            ? (row as any).campaign[0]
            : (row as any).campaign;
          const title = c?.title ?? "Campaign";
          const date = (row as any).updated_at ?? (row as any).offer_date;
          if (!date) continue;
          const dateISO =
            typeof date === "string" ? date : new Date(date).toISOString();
          const dateStr = new Date(date).toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
            year: "numeric",
          });
          if ((row as any).status === "offered") {
            activities.push({
              id: `cc-offer-${(row as any).id}`,
              type: "offer",
              label: `New offer – ${title}`,
              date: dateStr,
              dateISO,
            });
          } else if (
            ["approved", "ready_to_post"].includes((row as any).status)
          ) {
            activities.push({
              id: `cc-approved-${(row as any).id}`,
              type: "approved",
              label: `Content approved – ${title}`,
              date: dateStr,
              dateISO,
            });
          } else if ((row as any).status === "needs_revision") {
            activities.push({
              id: `cc-revision-${(row as any).id}`,
              type: "revision",
              label: `Revision requested – ${title}`,
              date: dateStr,
              dateISO,
            });
          } else if (
            ["posted_verified", "paid"].includes((row as any).status)
          ) {
            activities.push({
              id: `cc-done-${(row as any).id}`,
              type: "earning",
              label: `Completed – ${title}`,
              date: dateStr,
              dateISO,
            });
          }
        }

        if (walletId) {
          const { data: ledgerRows } = await supabase
            .from("wallet_ledger")
            .select(
              "ledger_id,type,amount,created_at,cc:creator_campaigns(campaign:campaigns(title))"
            )
            .eq("wallet_id", walletId)
            .order("created_at", { ascending: false })
            .limit(20);

          for (const l of ledgerRows ?? []) {
            const cc = (l as any).cc;
            const campaignTitle = cc?.campaign?.title;
            const date = (l as any).created_at;
            if (!date) continue;
            const dateISO =
              typeof date === "string" ? date : new Date(date).toISOString();
            const dateStr = new Date(date).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
              year: "numeric",
            });
            if ((l as any).type === "withdrawal") {
              activities.push({
                id: `ledger-${(l as any).ledger_id}`,
                type: "payout",
                label: "Payout sent",
                date: dateStr,
                dateISO,
              });
            } else if (
              (l as any).type === "campaign_earning" &&
              campaignTitle
            ) {
              activities.push({
                id: `ledger-earn-${(l as any).ledger_id}`,
                type: "earning",
                label: `Campaign earning – ${campaignTitle}`,
                date: dateStr,
                dateISO,
              });
            }
          }
        }

        activities.sort((a, b) => (b.dateISO > a.dateISO ? 1 : -1));
        const deduped = activities.slice(0, 20);
        if (!cancelled) setItems(deduped);
      } catch {
        if (!cancelled) setItems([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (loading) {
    if (isDropdown) {
      return (
        <div className="space-y-2">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton
              key={i}
              className="h-12 rounded-lg bg-white/[0.06]"
            />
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

  if (isDropdown) {
    return (
      <>
        {items.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 text-center">
            No activity yet.
          </p>
        ) : (
          <div className="space-y-1">
            {items.map((item) => {
              const Icon = getTypeIcon(item.type);
              return (
                <div
                  key={item.id}
                  className="flex items-center gap-2.5 py-2.5 px-2 rounded-lg border border-transparent hover:bg-white/[0.04]"
                >
                  <div className="w-8 h-8 rounded-md bg-white/[0.06] flex items-center justify-center flex-shrink-0">
                    <Icon className="w-4 h-4 text-slate-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-white truncate">
                      {item.label}
                    </p>
                    <p className="text-[10px] text-slate-500">{item.date}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <h1 className="text-2xl font-bold text-white mb-4">Activity</h1>
      <p className="text-sm text-slate-400 mb-6">
        Recent offers, approvals, and payouts.
      </p>
      {items.length === 0 ? (
        <div className="py-12 text-center">
          <div className="w-12 h-12 rounded-xl bg-white/[0.03] flex items-center justify-center mx-auto mb-4">
            <Bell className="w-6 h-6 text-slate-600" />
          </div>
          <p className="text-sm text-slate-500">No activity yet.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((item, index) => {
            const Icon = getTypeIcon(item.type);
            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.03 }}
                className="flex items-center gap-3 p-4 rounded-xl bg-[#0D0D0D]/50 border border-white/[0.06]"
              >
                <div className="w-10 h-10 rounded-lg bg-white/[0.06] flex items-center justify-center flex-shrink-0">
                  <Icon className="w-5 h-5 text-slate-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white truncate">
                    {item.label}
                  </p>
                  <p className="text-xs text-slate-500">{item.date}</p>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
