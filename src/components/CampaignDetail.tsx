import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Upload as UploadIcon,
  Trophy,
  ExternalLink,
  XCircle,
  Music,
  Hash,
  FileText,
  Link2,
} from "lucide-react";
import type { Campaign, OfferData, FeedbackData } from "../app-types";
import { OfferPage } from "./OfferPage";
import { SMPanelOfferPage } from "./SMPanelOfferPage";
import { ContestOfferPage } from "./ContestOfferPage";
import { UploadContent } from "./UploadContent";
import { FeedbackPage } from "./FeedbackPage";
import { UnderReview } from "./UnderReview";
import { PostSubmission } from "./PostSubmission";
import { PaymentStatus } from "./PaymentStatus";
import { Button } from "./Button";
import { useState, useEffect } from "react";
import { motion } from "motion/react";
import { supabase } from "../utils/supabase/client";
import { toast } from "sonner";
import { Currency, formatCurrency } from "../utils/currency";
import { useVerificationStatus } from "../hooks/use-verification-status";

interface CampaignDetailProps {
  campaign: Campaign;
  onBack: () => void;
  onAccept: (amount: number) => void;
  onDecline: () => void;
  onUploadSubmit: () => void;
  onFeedbackUpload: () => void;
  onPostConfirm: () => void;
  onDemoApprove?: () => void;
  onSmPanelSubmit?: (proofFile: File) => Promise<void>;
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
  onSmPanelSubmit,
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

  const isContestView = campaign.campaignType === "contest";
  const isSmPanelView = campaign.campaignType === "sm_panel";

  // Define workflow steps
  const defaultSteps = [
    { id: "offered", label: "Offer", status: "offered" },
    { id: "accepted", label: "Upload", status: "accepted" },
    { id: "submitted", label: "Review", status: "submitted" },
    { id: "approved", label: "Post", status: "approved" },
    { id: "posted", label: "Payment", status: "posted" },
  ];

  const smPanelSteps = [
    { id: "offered", label: "Offer", status: "offered" },
    { id: "accepted", label: "Task", status: "accepted" },
    { id: "posted_submitted", label: "Review", status: "posted_submitted" },
    { id: "verified", label: "Payment", status: "posted_verified" },
  ];

  const contestSteps = [
    { id: "offer", label: "Offer", status: "offer" },
    { id: "submit", label: "Submit", status: "submit" },
    { id: "review", label: "Review", status: "review" },
    { id: "payment", label: "Payment", status: "payment" },
  ];

  const steps = isSmPanelView
    ? smPanelSteps
    : isContestView
      ? contestSteps
      : defaultSteps;

  const currentStepIndex = steps.findIndex((s) => {
    if (s.status === campaign.status) return true;
    if (
      s.status === "posted" &&
      ["posted_verified", "paid"].includes(campaign.status)
    )
      return true;
    if (
      s.status === "posted_verified" &&
      ["posted_verified", "paid"].includes(campaign.status)
    )
      return true;
    return false;
  });

  const [showReUpload, setShowReUpload] = useState(false);
  const [smProofFile, setSmProofFile] = useState<File | null>(null);
  const [smSubmitting, setSmSubmitting] = useState(false);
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

  // Get creator ID for real-time verification updates
  const [creatorId, setCreatorId] = useState<string>('');
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: session } = await supabase.auth.getSession();
      const userId = session?.session?.user?.id;
      if (!cancelled && userId) {
        setCreatorId(userId);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Real-time verification status updates (shows toast notifications)
  useVerificationStatus({
    creatorId,
    onStatusChange: (update) => {
      console.log('[CampaignDetail] Verification update:', update);
      // App.tsx handles state updates
      // This hook just provides immediate toast notifications
    }
  });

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

  const contestStepIndex =
    isContestView && steps === contestSteps
      ? !contestEntry && canSubmit
        ? 1
        : contestEntry?.status === "pending_review" ||
            contestEntry?.status === "rejected"
          ? 2
          : contestEntry?.status === "selected" || (contestEnded && contestEntry)
            ? 3
            : 0
      : -1;

  const stepIndex =
    contestStepIndex >= 0
      ? contestStepIndex
      : currentStepIndex >= 0
        ? currentStepIndex
        : steps.length - 1;

  const handleSubmitContestEntry = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate URL is provided
    if (!contestPostUrl || !contestPostUrl.trim()) {
      toast.error('Please enter your post URL');
      return;
    }

    if (!campaign.campaignId) return;

    // Validate platform matches campaign requirement
    const platform = campaign.contestRules?.platform;
    if (platform) {
      const urlLower = contestPostUrl.toLowerCase();
      if (
        (platform === 'tiktok' && !urlLower.includes('tiktok.com')) ||
        (platform === 'instagram' && !urlLower.includes('instagram.com')) ||
        (platform === 'youtube' && !urlLower.includes('youtube.com') && !urlLower.includes('youtu.be'))
      ) {
        toast.error(`Post must be on ${platform}`, {
          description: 'Please make sure you\'re submitting the correct platform URL'
        });
        return;
      }
    }

    // Show warning if required sound is mentioned
    if (campaign.contestRules?.must_use_sound) {
      const confirmed = window.confirm(
        'Did you use the required sound in your video?\n\nMake sure your video uses the exact sound specified in the requirements.'
      );
      if (!confirmed) return;
    }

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

  return (
    <div className="min-h-screen bg-[#0A0A0A]">
      {/* Header */}
      <div className="sticky top-0 z-50 bg-[#0A0A0A]/95 border-b border-white/[0.06] backdrop-blur-xl">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4 h-16">
            <button
              onClick={onBack}
              className="flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Campaigns
            </button>
            <div className="text-sm text-slate-500">
              {campaign.brand} • {campaign.platform}
            </div>
            {campaign.source === "dttracker" && (
              <span className="px-2 py-0.5 rounded-md text-xs font-medium border bg-indigo-500/10 text-indigo-400 border-indigo-500/20">
                Managed via DTTracker
              </span>
            )}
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

      {/* Timeline - same progress bar for requests, contests, and SM panel */}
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

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {isContestView ? (
          <>
            {contestEntryLoading ? (
              <div className="text-slate-400 py-8 text-center">
                Loading your entry…
              </div>
            ) : contestEntry ? (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-6"
              >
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
              </motion.div>
            ) : canSubmit ? (
              <ContestOfferPage
                campaign={campaign}
                postUrl={contestPostUrl}
                note={contestNote}
                onPostUrlChange={setContestPostUrl}
                onNoteChange={setContestNote}
                onSubmit={handleSubmitContestEntry}
                submitting={contestSubmitLoading}
                currency={currency}
              />
            ) : contestEnded && !contestEntry ? (
              <p className="text-slate-400 py-8 text-center">
                This contest has ended.
              </p>
            ) : null}
          </>
        ) : isSmPanelView ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            {/* Task Info Card (when not on offer page) */}
            {campaign.status !== "offered" && (
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-6">
                <h3 className="text-base font-semibold text-white mb-2">
                  SM Panel Task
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
                  {formatCurrency(campaign.compensation ?? 0, currency)}
                </p>
              </div>
            )}

            {/* SM Panel Task Instructions - shown when accepted */}
            {campaign.status === "accepted" && (
              <div className="rounded-xl border border-green-500/20 bg-green-500/5 p-6">
                <h3 className="text-base font-semibold text-white mb-4 flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-green-400" />
                  Task Instructions
                </h3>
                <div className="space-y-3">
                  <div className="flex items-start gap-2.5">
                    <FileText className="w-4 h-4 mt-0.5 text-green-400 flex-shrink-0" />
                    <div>
                      <p className="text-sm text-slate-200 font-medium">Task Type</p>
                      <p className="text-xs text-slate-300 mt-0.5 capitalize">
                        {campaign.smPanelActivityType?.replace(/_/g, " ") ?? "Complete the task"}
                      </p>
                    </div>
                  </div>
                  {campaign.deliverable && (
                    <div className="flex items-start gap-2.5">
                      <FileText className="w-4 h-4 mt-0.5 text-green-400 flex-shrink-0" />
                      <div>
                        <p className="text-sm text-slate-200 font-medium">Instructions</p>
                        <p className="text-xs text-slate-300 mt-1 whitespace-pre-wrap">
                          {campaign.deliverable}
                        </p>
                      </div>
                    </div>
                  )}
                  <div className="mt-4 rounded-lg bg-white/[0.02] border border-white/[0.04] p-3">
                    <p className="text-xs text-slate-200 font-medium mb-1.5">
                      <strong>Proof Required:</strong>
                    </p>
                    <p className="text-xs text-slate-400">
                      Upload a screenshot showing you completed the task. For example:
                    </p>
                    <ul className="text-xs text-slate-400 mt-1.5 space-y-0.5 list-disc list-inside ml-2">
                      {campaign.smPanelActivityType === "like" && (
                        <>
                          <li>Like button/heart is filled/colored (showing you liked it)</li>
                          <li>Post is visible in the screenshot</li>
                          <li>Your account name is visible</li>
                        </>
                      )}
                      {campaign.smPanelActivityType === "comment" && (
                        <>
                          <li>Your comment is visible on the post</li>
                          <li>Your username matches your profile</li>
                          <li>Comment is appropriate and relevant</li>
                        </>
                      )}
                      {campaign.smPanelActivityType === "share" && (
                        <>
                          <li>Share dialog or confirmation is visible</li>
                          <li>Original post reference is shown</li>
                          <li>Your account is performing the share</li>
                        </>
                      )}
                      {!["like", "comment", "share"].includes(campaign.smPanelActivityType || "") && (
                        <li>Clear proof showing the completed {campaign.smPanelActivityType?.replace(/_/g, " ")}</li>
                      )}
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {/* Offered: premium offer page */}
            {campaign.status === "offered" && (
              <SMPanelOfferPage
                campaign={campaign}
                onAccept={(amount) => onAccept(amount)}
                onDecline={onDecline}
                currency={currency}
              />
            )}

            {/* Accepted: Upload proof screenshot - same layout as requests "Submit Your Post" */}
            {campaign.status === "accepted" && (
              <div className="max-w-2xl mx-auto">
                <div className="mb-8 text-center">
                  <div className="w-16 h-16 bg-emerald-500/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
                    <UploadIcon className="w-8 h-8 text-emerald-400" />
                  </div>
                  <h1 className="text-2xl font-bold text-white mb-2">
                    Submit Your Proof
                  </h1>
                  <p className="text-sm text-slate-400">
                    Upload a screenshot showing you completed the task.
                  </p>
                </div>

                <div className="bg-[#0D0D0D]/50 border border-white/[0.06] rounded-xl p-6 mb-6">
                  <label className="block text-sm font-medium text-white mb-3">
                    Screenshot
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      setSmProofFile(e.target.files?.[0] || null)
                    }
                    className="w-full px-4 py-3 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-white file:text-black file:text-sm file:font-medium hover:file:bg-white/90"
                  />
                  <p className="mt-2 text-xs text-slate-500">
                    Upload a clear screenshot showing the completed task (e.g.
                    the like, comment, share, or post).
                  </p>
                </div>

                <Button
                  variant="primary"
                  disabled={!smProofFile || smSubmitting}
                  onClick={async () => {
                    if (!smProofFile) {
                      toast.error('Please select a screenshot to upload', {
                        description: 'Upload a screenshot showing proof of task completion'
                      });
                      return;
                    }

                    if (!onSmPanelSubmit) return;

                    if (!smProofFile.type.startsWith('image/')) {
                      toast.error('Please upload an image file', {
                        description: 'Accepted formats: JPG, PNG, WebP'
                      });
                      return;
                    }

                    const maxSize = 10 * 1024 * 1024; // 10MB
                    if (smProofFile.size > maxSize) {
                      toast.error('Image file is too large', {
                        description: 'Maximum file size is 10MB'
                      });
                      return;
                    }

                    setSmSubmitting(true);
                    try {
                      await onSmPanelSubmit(smProofFile);
                    } finally {
                      setSmSubmitting(false);
                    }
                  }}
                >
                  {smSubmitting ? "Uploading…" : "Submit Proof"}
                </Button>
              </div>
            )}

            {/* Submitted: Under review */}
            {(campaign.status === "posted_submitted" ||
              campaign.status === "submitted") && (
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-6 space-y-3">
                <div className="flex items-center gap-2">
                  <Clock className="w-5 h-5 text-amber-400" />
                  <h3 className="text-base font-semibold text-white">
                    Under Review
                  </h3>
                </div>
                <p className="text-sm text-slate-400">
                  Your proof has been submitted and is being reviewed.
                  {campaign.smVerificationStatus === "pending" &&
                    " Verification is pending."}
                  {campaign.smVerificationStatus === "needs_review" &&
                    " An admin will review shortly."}
                </p>
                {campaign.proofAssetUrl && (
                  <div className="mt-3">
                    <p className="text-xs text-slate-500 mb-2">
                      Your submitted screenshot:
                    </p>
                    <img
                      src={campaign.proofAssetUrl}
                      alt="Proof screenshot"
                      className="max-w-full max-h-48 rounded-lg border border-white/[0.06]"
                    />
                  </div>
                )}
              </div>
            )}

            {/* Verified */}
            {(campaign.status === "posted_verified" ||
              campaign.status === "paid" ||
              campaign.smVerificationStatus === "verified") && (
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-6 space-y-3">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  <h3 className="text-base font-semibold text-white">
                    Verified
                  </h3>
                </div>
                <p className="text-sm text-slate-400">
                  {campaign.status === "paid"
                    ? `Your task has been verified and ${formatCurrency(
                        Math.round((campaign.rate ?? campaign.compensation ?? 0) * 0.98),
                        currency,
                      )} has been credited to your wallet.`
                    : "Your task has been verified. Payment will be processed."}
                </p>
                {campaign.proofAssetUrl && (
                  <img
                    src={campaign.proofAssetUrl}
                    alt="Proof"
                    className="max-w-full max-h-32 rounded-lg border border-white/[0.06] mt-2"
                  />
                )}
              </div>
            )}

            {/* Rejected */}
            {campaign.smVerificationStatus === "rejected" && (
              <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-6 space-y-3">
                <div className="flex items-center gap-2">
                  <XCircle className="w-5 h-5 text-red-400" />
                  <h3 className="text-base font-semibold text-white">
                    Rejected
                  </h3>
                </div>
                <p className="text-sm text-slate-400">
                  Your proof was not accepted. Please contact support if you
                  believe this is an error.
                </p>
              </div>
            )}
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
