import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Upload as UploadIcon,
  Trophy,
  ExternalLink,
} from "lucide-react";
import type { Campaign, OfferData, FeedbackData } from "../app-types";
import { OfferPage } from "./OfferPage";
import { UploadContent } from "./UploadContent";
import { FeedbackPage } from "./FeedbackPage";
import { UnderReview } from "./UnderReview";
import { PostSubmission } from "./PostSubmission";
import { PaymentStatus } from "./PaymentStatus";
import { useState, useEffect } from "react";
import { motion } from "motion/react";
import { supabase } from "../utils/supabase/client";
import { toast } from "sonner";
import logo from "figma:asset/fcad7446971be733d3427a6b22f8f64253529daf.png";
import { Currency, formatCurrency } from "../utils/currency";

interface CampaignDetailProps {
  campaign: Campaign;
  onBack: () => void;
  onAccept: (amount: number) => void;
  onDecline: () => void;
  onUploadSubmit: () => void;
  onFeedbackUpload: () => void;
  onPostConfirm: () => void;
  onDemoApprove?: () => void;
  currency?: Currency;
}

export function CampaignDetail({
  campaign,
  onBack,
  onAccept,
  onDecline,
  onUploadSubmit,
  onFeedbackUpload,
  onPostConfirm,
  onDemoApprove,
  currency = "NGN",
}: CampaignDetailProps) {
  // Convert campaign data to offer data format
  const rate = campaign.rate ?? campaign.compensation;
  const offerData: OfferData = {
    brand: campaign.brand,
    brandLogo: campaign.brandLogo || "",
    campaignTitle: campaign.title,
    amount: rate,
    counterAmount: rate * 1.2,
    deliverables: campaign.deliverable
      ? campaign.deliverable.split(/\n/).filter(Boolean)
      : [
          "60-second video showcasing the product",
          "Include product demo",
          "Use trending audio",
          "Tag brand and use campaign hashtag",
        ],
    deadline: campaign.deadline,
    expiresIn: "24h",
  };

  const feedbackData: FeedbackData = {
    items: campaign.lastFeedback
      ? [campaign.lastFeedback]
      : [
          "Please show the product application more clearly in the first 10 seconds",
          "Audio levels are slightly low—can you increase volume?",
          "Add text overlay with product name at 0:15",
          "End with our tagline",
        ],
  };

  // Define workflow steps
  const steps = [
    { id: "offered", label: "Offer", status: "offered" },
    { id: "accepted", label: "Upload", status: "accepted" },
    { id: "submitted", label: "Review", status: "submitted" },
    { id: "approved", label: "Post", status: "approved" },
    { id: "posted", label: "Payment", status: "posted" },
  ];

  const currentStepIndex = steps.findIndex((s) => {
    if (s.status === campaign.status) return true;
    if (
      s.status === "posted" &&
      ["posted_verified", "paid"].includes(campaign.status)
    )
      return true;
    return false;
  });
  const stepIndex = currentStepIndex >= 0 ? currentStepIndex : steps.length - 1;

  const [showReUpload, setShowReUpload] = useState(false);
  const version =
    campaign.status === "needs_revision" && campaign.lastFeedback ? 2 : 1;
  const lastFeedback = campaign.lastFeedback;

  const handleUploadSubmit = (data: {
    type: "file" | "drive_link";
    url: string;
    note?: string;
  }) => {
    setShowReUpload(false);
    onUploadSubmit();
  };

  const handleFeedbackUpload = () => {
    setShowReUpload(true);
  };

  const [postToken, setPostToken] = useState<string | null>(null);
  useEffect(() => {
    if (campaign.status !== "approved" || !campaign.id) {
      setPostToken(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data } = await supabase.rpc("get_or_create_post_submit_token", {
        p_creator_campaign_id: campaign.id,
      });
      const res = data as { ok?: boolean; token?: string } | null;
      if (!cancelled && res?.ok && res.token) setPostToken(res.token);
    })();
    return () => {
      cancelled = true;
    };
  }, [campaign.status, campaign.id]);

  // Contest: load current user's entry
  const [contestEntry, setContestEntry] = useState<{
    id: string;
    post_url: string;
    status: string;
    rank: number | null;
  } | null>(null);
  const [contestEntryLoading, setContestEntryLoading] = useState(false);
  const [contestSubmitLoading, setContestSubmitLoading] = useState(false);
  const [contestPostUrl, setContestPostUrl] = useState("");
  const [contestNote, setContestNote] = useState("");

  useEffect(() => {
    if (campaign.campaignType !== "contest" || !campaign.campaignId) {
      setContestEntry(null);
      return;
    }
    let cancelled = false;
    (async () => {
      setContestEntryLoading(true);
      try {
        const { data: session } = await supabase.auth.getSession();
        const userId = session?.data?.session?.user?.id;
        if (!userId) {
          setContestEntry(null);
          return;
        }
        const { data: row } = await supabase
          .from("contest_entries")
          .select("id, post_url, status, rank")
          .eq("campaign_id", campaign.campaignId)
          .eq("creator_id", userId)
          .maybeSingle();
        if (!cancelled && row) {
          setContestEntry({
            id: row.id,
            post_url: row.post_url ?? "",
            status: row.status ?? "pending_review",
            rank: row.rank ?? null,
          });
        } else {
          setContestEntry(null);
        }
      } catch {
        if (!cancelled) setContestEntry(null);
      } finally {
        if (!cancelled) setContestEntryLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [campaign.campaignType, campaign.campaignId]);

  const contestEnded = campaign.contestEndAt
    ? new Date(campaign.contestEndAt) <= new Date()
    : false;
  const canSubmit =
    campaign.campaignType === "contest" &&
    campaign.campaignId &&
    !contestEnded &&
    !contestEntry;

  const handleSubmitContestEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campaign.campaignId || !contestPostUrl.trim()) return;
    setContestSubmitLoading(true);
    try {
      const { data, error } = await supabase.rpc("submit_contest_entry", {
        p_campaign_id: campaign.campaignId,
        p_post_url: contestPostUrl.trim(),
        p_note: contestNote.trim() || null,
      });
      const res = (data as { ok?: boolean; error?: string }) ?? {};
      if (error) throw new Error(error.message);
      if (res.ok) {
        // Fetch the created entry to get its ID
        const { data: session } = await supabase.auth.getSession();
        if (session?.session?.user?.id) {
          const { data: entry } = await supabase
            .from("contest_entries")
            .select("id")
            .eq("campaign_id", campaign.campaignId)
            .eq("creator_id", session.session.user.id)
            .single();

          // Sync contest entry submission to DTTracker
          if (entry?.id && session.session.access_token) {
            try {
              const syncUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/make-server-8061e72e/sync/contest-entry-submitted`;
              await fetch(syncUrl, {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${session.session.access_token}`,
                },
                body: JSON.stringify({
                  entryId: entry.id,
                  campaignId: campaign.campaignId,
                  creatorId: session.session.user.id,
                  postUrl: contestPostUrl.trim(),
                }),
              }).catch((err) => {
                console.error("[sync] Failed to sync contest entry submission:", err);
              });
            } catch (err) {
              console.error("[sync] Error syncing contest entry submission:", err);
            }
          }
        }

        toast.success("Entry submitted");
        setContestPostUrl("");
        setContestNote("");
        setContestEntry({
          id: "",
          post_url: contestPostUrl.trim(),
          status: "pending_review",
          rank: null,
        });
      } else {
        toast.error(res.error ?? "Failed to submit");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to submit");
    } finally {
      setContestSubmitLoading(false);
    }
  };

  const isContestView = campaign.campaignType === "contest";
  const isSmPanelView = campaign.campaignType === "sm_panel";

  return (
    <div className="min-h-screen bg-[#0A0A0A]">
      {/* Header */}
      <div className="sticky top-0 z-50 bg-[#0A0A0A]/95 border-b border-white/[0.06] backdrop-blur-xl">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <img src={logo} alt="Dobble Tap" className="h-7 w-7" />
              <button
                onClick={onBack}
                className="flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Campaigns
              </button>
              {campaign.source === "dttracker" && (
                <span className="px-2 py-0.5 rounded-md text-xs font-medium border bg-indigo-500/10 text-indigo-400 border-indigo-500/20">
                  Managed via DTTracker
                </span>
              )}
            </div>
            <div className="text-sm text-slate-500">
              {campaign.brand} • {campaign.platform}
            </div>
          </div>
        </div>
        {campaign.source === "dttracker" && (
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-3 pt-0">
            <p className="text-xs text-slate-400">
              This execution is managed via DTTracker. Performance tracking and
              reporting live in DTTracker.
            </p>
          </div>
        )}
      </div>

      {/* Timeline - hide for contest (contest has its own flow) */}
      {!isContestView && (
        <div className="border-b border-white/[0.06] bg-[#0D0D0D]/30">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
            <div className="flex items-center justify-between">
              {steps.map((step, index) => (
                <div key={step.id} className="flex items-center flex-1">
                  <div className="flex flex-col items-center">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-colors ${
                        index <= stepIndex
                          ? "bg-white text-black"
                          : "bg-white/[0.06] text-slate-500"
                      }`}
                    >
                      {index < stepIndex ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : (
                        index + 1
                      )}
                    </div>
                    <div
                      className={`mt-2 text-xs font-medium ${
                        index <= stepIndex ? "text-white" : "text-slate-500"
                      }`}
                    >
                      {step.label}
                    </div>
                  </div>
                  {index < steps.length - 1 && (
                    <div
                      className={`flex-1 h-px mx-3 ${
                        index < stepIndex ? "bg-white" : "bg-white/[0.06]"
                      }`}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {isContestView ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-6">
              <div className="flex items-center gap-2 mb-4">
                <Trophy className="w-5 h-5 text-amber-400" />
                <h2 className="text-lg font-semibold text-white">Contest</h2>
              </div>
              {campaign.prizePoolTotal != null && (
                <p className="text-slate-300 mb-2">
                  Prize pool:{" "}
                  {formatCurrency(campaign.prizePoolTotal, currency)}
                </p>
              )}
              {campaign.contestEndAt && (
                <p className="text-slate-400 text-sm mb-4">
                  Ends:{" "}
                  {new Date(campaign.contestEndAt).toLocaleDateString(
                    undefined,
                    { year: "numeric", month: "long", day: "numeric" }
                  )}
                </p>
              )}
              {campaign.contestAudience && (
                <p className="text-slate-400 text-sm mb-4">
                  Open to:{" "}
                  {campaign.contestAudience === "fans_only"
                    ? `${campaign.brand} community only`
                    : "Everyone"}
                </p>
              )}
              {campaign.contestRules?.tiers &&
                campaign.contestRules.tiers.length > 0 && (
                  <div className="mb-4">
                    <p className="text-slate-300 text-sm font-medium mb-2">
                      Prize breakdown
                    </p>
                    <ul className="space-y-1.5 rounded-lg bg-black/20 p-3 border border-white/[0.04]">
                      {campaign.contestRules.tiers.map((tier, i) => (
                        <li
                          key={i}
                          className="flex justify-between items-center text-sm"
                        >
                          <span className="text-slate-400">
                            {tier.rankStart === tier.rankEnd
                              ? `Rank #${tier.rankStart}`
                              : `Rank #${tier.rankStart}–#${tier.rankEnd}`}
                          </span>
                          <span className="text-white font-medium">
                            {formatCurrency(tier.amountNgn, currency)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              <div className="mb-4 rounded-lg bg-[#0ea5e9]/5 border border-[#0ea5e9]/20 p-4">
                <p className="text-slate-300 text-sm font-medium mb-2">
                  How it works
                </p>
                <ul className="text-sm text-slate-400 space-y-1.5 list-disc list-inside">
                  <li>Submit your post URL by the contest end date.</li>
                  <li>
                    The brand reviews all entries and selects which are in the
                    running.
                  </li>
                  <li>
                    Final ranks (and prizes) are assigned by the brand and paid
                    out after the contest ends.
                  </li>
                  <li>
                    Ranking may be based on engagement, creativity, brand fit,
                    or other criteria.
                  </li>
                </ul>
                {campaign.contestRules?.selection_criteria?.trim() ? (
                  <>
                    <p className="text-sm text-slate-400 mt-2">
                      See Brief below if the brand has specified.
                    </p>
                    <div className="mt-3 pt-3 border-t border-white/[0.06]">
                      <p className="text-slate-400 text-sm font-medium mb-1">
                        Brief
                      </p>
                      <p className="text-sm text-white">
                        {campaign.contestRules.selection_criteria.trim()}
                      </p>
                    </div>
                  </>
                ) : null}
              </div>
              {campaign.contestRules?.must_use_sound && (
                <p className="text-slate-300 text-sm">
                  Must use official sound.
                </p>
              )}
              {campaign.contestRules?.hashtags_optional !== false && (
                <p className="text-slate-400 text-sm">Hashtags are optional.</p>
              )}
              {campaign.contestRules?.suggested_hashtags?.length ? (
                <p className="text-slate-400 text-sm">
                  Suggested:{" "}
                  {campaign.contestRules.suggested_hashtags.join(" ")}
                </p>
              ) : null}
            </div>

            {contestEntryLoading ? (
              <div className="text-slate-400 py-4">Loading your entry…</div>
            ) : contestEntry ? (
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-6">
                <h3 className="text-base font-semibold text-white mb-2">
                  Your entry
                </h3>
                <p className="text-sm text-slate-400 mb-2">
                  Status:{" "}
                  <span
                    className={
                      contestEntry.status === "selected"
                        ? "text-emerald-400"
                        : contestEntry.status === "rejected"
                        ? "text-red-400"
                        : "text-amber-400"
                    }
                  >
                    {contestEntry.status.replace(/_/g, " ")}
                  </span>
                </p>
                {contestEntry.post_url && (
                  <a
                    href={contestEntry.post_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-sm text-[#0ea5e9] hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    {contestEntry.post_url}
                  </a>
                )}
                {contestEnded &&
                  contestEntry.status === "selected" &&
                  contestEntry.rank != null && (
                    <p className="text-slate-300 mt-2">
                      Rank: #{contestEntry.rank}
                    </p>
                  )}
                {contestEnded && contestEntry.status === "selected" && (
                  <p className="text-slate-400 text-sm mt-2">
                    Payout will be processed by the campaign manager.
                  </p>
                )}
              </div>
            ) : canSubmit ? (
              <form
                onSubmit={handleSubmitContestEntry}
                className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-6 space-y-4"
              >
                <h3 className="text-base font-semibold text-white">
                  Submit your entry
                </h3>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">
                    Post URL *
                  </label>
                  <input
                    type="url"
                    value={contestPostUrl}
                    onChange={(e) => setContestPostUrl(e.target.value)}
                    placeholder="https://tiktok.com/..."
                    required
                    className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white placeholder-slate-500 focus:border-[#0ea5e9] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">
                    Note (optional)
                  </label>
                  <textarea
                    value={contestNote}
                    onChange={(e) => setContestNote(e.target.value)}
                    placeholder="Any note for the campaign manager"
                    rows={2}
                    className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white placeholder-slate-500 focus:border-[#0ea5e9] focus:outline-none resize-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={contestSubmitLoading}
                  className="px-4 py-2.5 rounded-lg bg-[#0ea5e9] text-white font-medium hover:bg-[#0ea5e9]/90 disabled:opacity-50"
                >
                  {contestSubmitLoading ? "Submitting…" : "Submit entry"}
                </button>
              </form>
            ) : contestEnded && !contestEntry ? (
              <p className="text-slate-400">This contest has ended.</p>
            ) : null}
          </motion.div>
        ) : isSmPanelView ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-6"
          >
            <h3 className="text-base font-semibold text-white mb-2">
              SM Panel task
            </h3>
            <p className="text-slate-400 text-sm mb-2">
              Activity:{" "}
              {campaign.smPanelActivityType?.replace(/_/g, " ") ?? "—"}
            </p>
            <p className="text-slate-300 text-sm">
              {campaign.deliverable || "Complete the task as described."}
            </p>
            <p className="text-slate-400 text-sm mt-4">
              Compensation:{" "}
              {formatCurrency(campaign.compensation ?? 0, currency)} (from your
              package tier)
            </p>
          </motion.div>
        ) : (
          <motion.div
            key={campaign.status}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            {campaign.status === "offered" && (
              <OfferPage
                data={offerData}
                onAccept={onAccept}
                onDecline={onDecline}
                currency={currency}
              />
            )}

            {(campaign.status === "accepted" ||
              campaign.status === "in_draft" ||
              (campaign.status === "needs_revision" && showReUpload)) && (
              <UploadContent
                campaign={{
                  id: campaign.id,
                  title: campaign.title,
                  brand: campaign.brand,
                  platform: campaign.platform,
                  status: campaign.status,
                }}
                version={version}
                lastFeedback={lastFeedback}
                onBack={onBack}
                onSubmit={handleUploadSubmit}
              />
            )}

            {campaign.status === "needs_revision" && !showReUpload && (
              <FeedbackPage
                data={feedbackData}
                onUpload={handleFeedbackUpload}
              />
            )}

            {campaign.status === "submitted" && (
              <UnderReview onDemoApprove={onDemoApprove} />
            )}

            {campaign.status === "approved" && (
              <PostSubmission
                onConfirm={onPostConfirm}
                token={postToken ?? undefined}
                campaignId={campaign.id}
              />
            )}

            {(campaign.status === "posted" ||
              campaign.status === "posted_verified" ||
              campaign.status === "paid") && (
              <PaymentStatus amount={campaign.rate} currency={currency} />
            )}
          </motion.div>
        )}
      </div>
    </div>
  );
}
