import {
  X,
  Trophy,
  ExternalLink,
  Check,
  XCircle,
  DollarSign,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "../utils/supabase/client";
import { formatCurrency } from "../utils/currency";
import { Skeleton } from "./ui/skeleton";

export interface ContestEntryRow {
  id: string;
  campaign_id: string;
  creator_id: string;
  post_url: string;
  note: string | null;
  status: "pending_review" | "selected" | "rejected";
  engagement_likes: number | null;
  engagement_views: number | null;
  rank: number | null;
  created_at: string;
  creatorName?: string;
}

interface ContestEntriesManagerProps {
  campaignId: string;
  campaignTitle: string;
  contestEndAt: string | null;
  onClose: () => void;
  onRefresh: () => void;
  currency?: "NGN" | "USD";
}

export function ContestEntriesManager({
  campaignId,
  campaignTitle,
  contestEndAt,
  onClose,
  onRefresh,
  currency = "NGN",
}: ContestEntriesManagerProps) {
  const [entries, setEntries] = useState<ContestEntryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [payoutLoading, setPayoutLoading] = useState(false);
  const [rankEdit, setRankEdit] = useState<Record<string, number>>({});
  const [likesEdit, setLikesEdit] = useState<Record<string, number>>({});

  const hasEnded = contestEndAt ? new Date(contestEndAt) <= new Date() : false;

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const { data: rows } = await supabase
          .from("contest_entries")
          .select(
            "id, campaign_id, creator_id, post_url, note, status, engagement_likes, engagement_views, rank, created_at"
          )
          .eq("campaign_id", campaignId)
          .order("created_at", { ascending: false });

        const creatorIds = [
          ...new Set((rows ?? []).map((r: any) => r.creator_id)),
        ];
        let nameByCreatorId: Record<string, string> = {};
        if (creatorIds.length > 0) {
          const { data: creators } = await supabase
            .from("creators")
            .select("creator_id, display_name")
            .in("creator_id", creatorIds);
          nameByCreatorId = (creators ?? []).reduce(
            (acc, c: any) => ({
              ...acc,
              [c.creator_id]: c.display_name ?? "Creator",
            }),
            {}
          );
        }

        setEntries(
          (rows ?? []).map((r: any) => ({
            id: r.id,
            campaign_id: r.campaign_id,
            creator_id: r.creator_id,
            post_url: r.post_url,
            note: r.note ?? null,
            status: r.status,
            engagement_likes: r.engagement_likes ?? null,
            engagement_views: r.engagement_views ?? null,
            rank: r.rank ?? null,
            created_at: r.created_at,
            creatorName: nameByCreatorId[r.creator_id] ?? "Creator",
          }))
        );
      } catch {
        setEntries([]);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [campaignId]);

  const updateStatus = async (
    entryId: string,
    status: "selected" | "rejected"
  ) => {
    setUpdating(true);
    try {
      const entry = entries.find((e) => e.id === entryId);
      const oldStatus = entry?.status || "pending_review";
      
      const { error } = await supabase
        .from("contest_entries")
        .update({ status, updated_at: new Date().toISOString() })
        .eq("id", entryId);
      if (error) throw error;
      
      // Sync status change to DTTracker
      try {
        const { data: session } = await supabase.auth.getSession();
        if (session?.session?.access_token) {
          const syncUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/make-server-8061e72e/sync/contest-entry-status-change`;
          await fetch(syncUrl, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${session.session.access_token}`,
            },
            body: JSON.stringify({
              entryId,
              oldStatus,
              newStatus: status,
            }),
          }).catch((err) => {
            console.error("[sync] Failed to sync contest entry status change:", err);
          });
        }
      } catch (syncErr) {
        console.error("[sync] Error syncing contest entry status change:", syncErr);
      }
      
      setEntries((prev) =>
        prev.map((e) => (e.id === entryId ? { ...e, status } : e))
      );
      toast.success(
        status === "selected" ? "Entry selected" : "Entry rejected"
      );
    } catch {
      toast.error("Failed to update");
    } finally {
      setUpdating(false);
    }
  };

  const updateRankAndEngagement = async (entryId: string) => {
    const rank = rankEdit[entryId];
    const likes = likesEdit[entryId];
    if (rank == null && likes == null) return;
    setUpdating(true);
    try {
      const updates: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };
      if (rank != null) updates.rank = rank;
      if (likes != null) updates.engagement_likes = likes;
      const { error } = await supabase
        .from("contest_entries")
        .update(updates)
        .eq("id", entryId);
      if (error) throw error;
      setEntries((prev) =>
        prev.map((e) =>
          e.id === entryId
            ? {
                ...e,
                rank: rank ?? e.rank,
                engagement_likes: likes ?? e.engagement_likes,
              }
            : e
        )
      );
      setRankEdit((prev) => ({ ...prev, [entryId]: undefined }));
      setLikesEdit((prev) => ({ ...prev, [entryId]: undefined }));
      toast.success("Updated");
    } catch {
      toast.error("Failed to update");
    } finally {
      setUpdating(false);
    }
  };

  const runPayout = async () => {
    setPayoutLoading(true);
    try {
      const { data, error } = await supabase.rpc("complete_contest_payout", {
        p_campaign_id: campaignId,
      });
      if (error) throw error;
      const res = (data as { ok?: boolean; error?: string }) ?? {};
      if (res.ok) {
        toast.success("Payouts completed");
        onRefresh();
        onClose();
      } else {
        toast.error(res.error ?? "Payout failed");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Payout failed");
    } finally {
      setPayoutLoading(false);
    }
  };

  const pending = entries.filter((e) => e.status === "pending_review");
  const selected = entries.filter((e) => e.status === "selected");

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          onClick={(e) => e.stopPropagation()}
          className="bg-[#0D0D0D] border border-white/[0.12] rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col"
        >
          <div className="flex items-center justify-between p-4 border-b border-white/[0.06]">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400" />
              <h2 className="text-lg font-semibold text-white">
                Contest entries – {campaignTitle}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton
                    key={i}
                    className="h-20 rounded-xl bg-white/[0.06]"
                  />
                ))}
              </div>
            ) : entries.length === 0 ? (
              <div className="text-center text-slate-400 py-8">
                No entries yet.
              </div>
            ) : (
              <>
                {hasEnded && selected.length > 0 && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={runPayout}
                      disabled={payoutLoading}
                      className="flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/30 font-medium hover:bg-amber-500/30 disabled:opacity-50"
                    >
                      <DollarSign className="w-4 h-4" />
                      {payoutLoading ? "Processing…" : "Run payouts"}
                    </button>
                  </div>
                )}
                <div className="space-y-3">
                  {entries.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-medium text-white">
                            {entry.creatorName}
                          </span>
                          <span
                            className={`ml-2 px-2 py-0.5 rounded text-xs font-medium border ${
                              entry.status === "selected"
                                ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                                : entry.status === "rejected"
                                ? "bg-red-500/10 text-red-400 border-red-500/20"
                                : "bg-amber-500/10 text-amber-400 border-amber-500/20"
                            }`}
                          >
                            {entry.status.replace(/_/g, " ")}
                          </span>
                          {entry.rank != null && (
                            <span className="ml-2 text-slate-400 text-sm">
                              Rank #{entry.rank}
                            </span>
                          )}
                        </div>
                        {entry.status === "pending_review" && (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => updateStatus(entry.id, "selected")}
                              disabled={updating}
                              className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 text-sm font-medium hover:bg-emerald-500/30 disabled:opacity-50"
                            >
                              <Check className="w-3.5 h-3.5" /> Select
                            </button>
                            <button
                              type="button"
                              onClick={() => updateStatus(entry.id, "rejected")}
                              disabled={updating}
                              className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-red-500/20 text-red-400 text-sm font-medium hover:bg-red-500/30 disabled:opacity-50"
                            >
                              <XCircle className="w-3.5 h-3.5" /> Reject
                            </button>
                          </div>
                        )}
                      </div>
                      {entry.post_url && (
                        <a
                          href={entry.post_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1.5 text-sm text-[#0ea5e9] hover:underline"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          {entry.post_url}
                        </a>
                      )}
                      {entry.status === "selected" && (
                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/[0.06]">
                          <label className="text-xs text-slate-500">
                            Rank:
                            <input
                              type="number"
                              min={1}
                              value={rankEdit[entry.id] ?? entry.rank ?? ""}
                              onChange={(e) =>
                                setRankEdit((prev) => ({
                                  ...prev,
                                  [entry.id]: parseInt(e.target.value, 10) || 0,
                                }))
                              }
                              className="ml-1 w-14 px-2 py-1 bg-white/[0.06] border border-white/[0.08] rounded text-white text-sm"
                            />
                          </label>
                          <label className="text-xs text-slate-500">
                            Likes:
                            <input
                              type="number"
                              min={0}
                              value={
                                likesEdit[entry.id] ??
                                entry.engagement_likes ??
                                ""
                              }
                              onChange={(e) =>
                                setLikesEdit((prev) => ({
                                  ...prev,
                                  [entry.id]: parseInt(e.target.value, 10) || 0,
                                }))
                              }
                              className="ml-1 w-20 px-2 py-1 bg-white/[0.06] border border-white/[0.08] rounded text-white text-sm"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => updateRankAndEngagement(entry.id)}
                            disabled={updating}
                            className="px-2 py-1 rounded-lg bg-white/[0.08] text-slate-300 text-xs font-medium hover:bg-white/[0.12] disabled:opacity-50"
                          >
                            Save
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
