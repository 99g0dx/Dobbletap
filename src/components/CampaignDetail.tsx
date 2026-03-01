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
import { useState, useEffect, useCallback, useRef } from "react";
import { motion } from "motion/react";
import { supabase } from "../utils/supabase/client";
import { toast } from "sonner";
import { Currency, formatCurrency } from "../utils/currency";
import { useVerificationStatus } from "../hooks/use-verification-status";

/** Creator social accounts (platform + handle) for platform-handle checks. */
export interface CreatorSocialForCampaign {
  platform: string;
  handle?: string;
}

interface CampaignDetailProps {
  campaign: Campaign;
  onBack: () => void;
  onAccept: (amount: number) => void;
  onDecline: () => void;
  onUploadSubmit: () => void;
  onFeedbackUpload: () => void;
  onPostConfirm: () => void;
  onDemoApprove?: () => void;
  /** For SM panel: proofFile = screenshot; storyUrl = story/link proof (for story activity types). */
  onSmPanelSubmit?: (proofFile?: File, storyUrl?: string) => Promise<void>;
  /** Creator's connected social accounts; used to require handle for contest platform. */
  creatorSocial?: CreatorSocialForCampaign[];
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
  creatorSocial = [],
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
  const isContestProofSubmission =
    isContestView &&
    (campaign.smPanelActivityType === "repost" ||
      campaign.smPanelActivityType === "share");
  const isProofBasedCampaign = isSmPanelView || isContestProofSubmission;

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

  const steps = isProofBasedCampaign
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
  const [smStoryUrl, setSmStoryUrl] = useState("");
  const [smSubmitting, setSmSubmitting] = useState(false);
  const isStoryActivity =
    campaign.smPanelActivityType === "instagram_story" ||
    campaign.smPanelActivityType === "tiktok_story";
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

  // Contest: load current user's entries (up to 5 per creator) — always visible, refetch on focus
  const [contestEntries, setContestEntries] = useState<
    { id: string; post_url: string; status: string; rank: number | null }[]
  >([]);
  const [contestEntryLoading, setContestEntryLoading] = useState(false);
  const [contestSubmitLoading, setContestSubmitLoading] = useState(false);
  const [contestPostUrl, setContestPostUrl] = useState("");
  const [contestNote, setContestNote] = useState("");

  // Cache entries for 45s to avoid redundant refetches (mount + INITIAL_SESSION + retries)
  const contestEntriesCacheExpiresAtRef = useRef(0);
  const CONTEST_ENTRIES_CACHE_MS = 45_000;

  const loadContestEntries = useCallback(async (bypassCache = false) => {
    const LOG = "[contest-entries]";
    if (campaign.campaignType !== "contest" || !campaign.campaignId) {
      console.log(LOG, "loadContestEntries skipped (not contest or no campaignId)", {
        campaignType: campaign.campaignType,
        campaignId: campaign.campaignId,
      });
      return;
    }
    if (
      campaign.smPanelActivityType === "repost" ||
      campaign.smPanelActivityType === "share"
    ) {
      console.log(LOG, "loadContestEntries skipped (repost/share contest)");
      return;
    }
    if (!bypassCache && Date.now() < contestEntriesCacheExpiresAtRef.current) {
      console.log(LOG, "loadContestEntries skipped (cache valid for", Math.round((contestEntriesCacheExpiresAtRef.current - Date.now()) / 1000), "s)");
      return;
    }
    console.log(LOG, "loadContestEntries start", { campaignId: campaign.campaignId });
    setContestEntryLoading(true);
    try {
      const { data: session } = await supabase.auth.getSession();
      let userId = session?.data?.session?.user?.id;
      if (!userId) {
        const { data: userData } = await supabase.auth.getUser();
        userId = userData?.user?.id ?? null;
      }
      if (!userId) {
        console.log(LOG, "loadContestEntries no userId (session not ready), setting entries to []");
        setContestEntries([]);
        return;
      }
      console.log(LOG, "loadContestEntries fetch", {
        campaignId: campaign.campaignId,
        userIdTail: userId.slice(-6),
      });
      const { data: rows, error } = await supabase
        .from("contest_entries")
        .select("id, post_url, status, rank")
        .eq("campaign_id", campaign.campaignId)
        .eq("creator_id", userId)
        .order("created_at", { ascending: true });
      if (error) {
        console.warn(LOG, "loadContestEntries supabase error", error);
        setContestEntries([]);
        return;
      }
      const entries = (rows ?? []).map((r) => ({
        id: r.id,
        post_url: r.post_url ?? "",
        status: r.status ?? "pending_review",
        rank: r.rank ?? null,
      }));
      contestEntriesCacheExpiresAtRef.current = Date.now() + CONTEST_ENTRIES_CACHE_MS;
      console.log(LOG, "loadContestEntries ok", {
        count: entries.length,
        entries: entries.map((e) => ({ id: e.id.slice(0, 8), status: e.status })),
      });
      setContestEntries(entries);
    } catch (err) {
      console.warn(LOG, "loadContestEntries catch", err);
      setContestEntries([]);
    } finally {
      setContestEntryLoading(false);
    }
  }, [campaign.campaignType, campaign.campaignId, campaign.smPanelActivityType]);

  // Load entries on mount and when campaign changes; refetch when auth session becomes available
  useEffect(() => {
    if (campaign.campaignType !== "contest" || !campaign.campaignId) {
      setContestEntries([]);
      return;
    }
    if (
      campaign.smPanelActivityType === "repost" ||
      campaign.smPanelActivityType === "share"
    ) {
      setContestEntries([]);
      return;
    }
    contestEntriesCacheExpiresAtRef.current = 0;
    let cancelled = false;
    const retryDelays = [400, 1000, 2000];
    let retryIndex = 0;
    let retryTimeout: ReturnType<typeof setTimeout> | null = null;

    const scheduleRetry = () => {
      if (cancelled || retryIndex >= retryDelays.length) return;
      const delay = retryDelays[retryIndex++];
      console.log("[contest-entries] mount: no userId, scheduling retry in", delay, "ms");
      retryTimeout = setTimeout(() => {
        if (!cancelled) loadContestEntries();
      }, delay);
    };

    (async () => {
      await loadContestEntries();
      if (cancelled) return;
      if (contestEntriesCacheExpiresAtRef.current > Date.now()) return;
      const { data: session } = await supabase.auth.getSession();
      const userId = session?.data?.session?.user?.id;
      if (!userId) scheduleRetry();
    })();

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (cancelled) return;
      if ((event === "INITIAL_SESSION" || event === "SIGNED_IN" || event === "TOKEN_REFRESHED") && session?.user?.id) {
        console.log("[contest-entries] auth state", event, ", refetching entries");
        loadContestEntries(false);
      }
    });

    return () => {
      cancelled = true;
      if (retryTimeout != null) clearTimeout(retryTimeout);
      sub?.subscription?.unsubscribe();
    };
  }, [loadContestEntries, campaign.campaignType, campaign.campaignId, campaign.smPanelActivityType]);

  // Refetch entries when user returns to the tab so they always see up-to-date list (e.g. after admin review)
  useEffect(() => {
    if (campaign.campaignType !== "contest" || !campaign.campaignId) return;
    if (
      campaign.smPanelActivityType === "repost" ||
      campaign.smPanelActivityType === "share"
    )
      return;
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        console.log("[contest-entries] visibility: tab visible, refetching entries");
        loadContestEntries(false);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [loadContestEntries, campaign.campaignType, campaign.campaignId, campaign.smPanelActivityType]);

  const CONTEST_MAX_ENTRIES = 5;
  const contestEntryCount = contestEntries.length;
  const contestEnded = campaign.contestEndAt
    ? new Date(campaign.contestEndAt) <= new Date()
    : false;
  const requiredContestPlatform = (
    campaign.contestRules?.platform ?? campaign.platform ?? "tiktok"
  ).toLowerCase().trim();
  const normalizedPlatform =
    requiredContestPlatform === "instagram"
      ? "instagram"
      : requiredContestPlatform === "youtube"
        ? "youtube"
        : "tiktok";
  const hasPlatformHandle =
    creatorSocial.some(
      (s) =>
        s.platform?.toLowerCase().trim() === normalizedPlatform &&
        (s.handle ?? "").trim() !== ""
    );
  const canSubmit =
    campaign.campaignType === "contest" &&
    campaign.campaignId &&
    !contestEnded &&
    contestEntryCount < CONTEST_MAX_ENTRIES &&
    hasPlatformHandle;

  const showConnectPlatformMessage =
    campaign.campaignType === "contest" &&
    campaign.campaignId &&
    !contestEnded &&
    contestEntryCount < CONTEST_MAX_ENTRIES &&
    !hasPlatformHandle;
  const platformDisplayName =
    normalizedPlatform === "instagram"
      ? "Instagram"
      : normalizedPlatform === "youtube"
        ? "YouTube"
        : "TikTok";

  const hasPendingOrRejected = contestEntries.some(
    (e) => e.status === "pending_review" || e.status === "rejected"
  );
  const hasSelected = contestEntries.some((e) => e.status === "selected");
  const contestStepIndex =
    isContestView && steps === contestSteps
      ? canSubmit
        ? 1
        : hasPendingOrRejected
          ? 2
          : hasSelected || (contestEnded && contestEntryCount > 0)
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

    if (!campaign.campaignId) return;
    if (!hasPlatformHandle) {
      toast.error(
        `Connect your ${platformDisplayName} account in Profile to participate in this contest.`
      );
      return;
    }

    // Validate URL is provided
    if (!contestPostUrl || !contestPostUrl.trim()) {
      toast.error('Please enter your post URL');
      return;
    }

    // Validate platform matches campaign requirement
    const requiredPlatform = (
      campaign.contestRules?.platform ?? campaign.platform ?? ""
    ).toLowerCase();
    if (requiredPlatform) {
      const urlLower = contestPostUrl.toLowerCase();
      const wrongPlatform =
        (requiredPlatform === "tiktok" && !urlLower.includes("tiktok.com")) ||
        (requiredPlatform === "instagram" &&
          !urlLower.includes("instagram.com")) ||
        (requiredPlatform === "youtube" &&
          !urlLower.includes("youtube.com") &&
          !urlLower.includes("youtu.be"));
      if (wrongPlatform) {
        const platformDisplayName =
          requiredPlatform === "instagram"
            ? "Instagram"
            : requiredPlatform === "youtube"
              ? "YouTube"
              : "TikTok";
        toast.error("Wrong platform", {
          description: `This contest requires a ${platformDisplayName} post. Please paste a link to your ${platformDisplayName} post.`,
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
        console.log("[contest-entries] submit ok, refetching entries");
        await loadContestEntries(true);
        toast.success("Entry submitted");
        setContestPostUrl("");
        setContestNote("");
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
        {isContestView && !isContestProofSubmission ? (
          <>
            {contestEntryLoading ? (
              <div className="text-slate-400 py-8 text-center">
                Loading your entries…
              </div>
            ) : (
              <div className="space-y-6">
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-6"
                >
                  <h3 className="text-base font-semibold text-white mb-3">
                    Your entries ({contestEntryCount}/{CONTEST_MAX_ENTRIES})
                  </h3>
                  <p className="text-slate-400 text-xs mb-3">
                    You can submit up to {CONTEST_MAX_ENTRIES} entries. Track status below so you don&apos;t send more than allowed.
                  </p>
                  {contestEntryCount === 0 ? (
                    <p className="text-slate-500 text-sm">No entries yet.</p>
                  ) : (
                    <ul className="space-y-3">
                      {contestEntries.map((entry, i) => (
                        <li
                          key={entry.id}
                          className="flex flex-wrap items-start gap-2 text-sm border-b border-white/[0.04] pb-3 last:border-0 last:pb-0 last:mb-0"
                        >
                          <span className="font-medium text-slate-400 shrink-0">#{i + 1}</span>
                          <span
                            className={`shrink-0 px-2 py-0.5 rounded text-xs font-medium ${
                              entry.status === "selected"
                                ? "text-emerald-400 bg-emerald-500/10"
                                : entry.status === "rejected"
                                  ? "text-red-400 bg-red-500/10"
                                  : "text-amber-400 bg-amber-500/10"
                            }`}
                          >
                            {entry.status === "pending_review"
                              ? "pending review"
                              : entry.status.replace(/_/g, " ")}
                          </span>
                          {entry.post_url && (
                            <a
                              href={entry.post_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1.5 text-[#0ea5e9] hover:underline break-all"
                            >
                              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                              <span className="break-all">{entry.post_url}</span>
                            </a>
                          )}
                          {contestEnded &&
                            entry.status === "selected" &&
                            entry.rank != null && (
                              <span className="text-slate-300 text-xs">
                                Rank #{entry.rank}
                              </span>
                            )}
                        </li>
                      ))}
                    </ul>
                  )}
                  {contestEnded &&
                    contestEntries.some((e) => e.status === "selected") && (
                      <p className="text-slate-400 text-sm mt-3">
                        Payout will be processed by the campaign manager.
                      </p>
                    )}
                </motion.div>
                {canSubmit ? (
                  <div>
                    <p className="text-slate-400 text-sm mb-2">
                      {contestEntryCount === 0
                        ? "Submit your first entry below."
                        : `Add another entry below (${contestEntryCount}/${CONTEST_MAX_ENTRIES} used).`}
                    </p>
                    <ContestOfferPage
                      campaign={campaign}
                      postUrl={contestPostUrl}
                      note={contestNote}
                      onPostUrlChange={setContestPostUrl}
                      onNoteChange={setContestNote}
                      onSubmit={handleSubmitContestEntry}
                      submitting={contestSubmitLoading}
                      currency={currency}
                      entryCount={contestEntryCount}
                      maxEntries={CONTEST_MAX_ENTRIES}
                    />
                  </div>
                ) : showConnectPlatformMessage ? (
                  <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
                    <p className="text-amber-400 text-sm font-medium mb-1">
                      Connect your {platformDisplayName} account to participate
                    </p>
                    <p className="text-slate-400 text-sm">
                      This contest requires a {platformDisplayName} post. Go to
                      Profile → Social to connect your {platformDisplayName}{" "}
                      account, then return here to submit an entry.
                    </p>
                  </div>
                ) : contestEntryCount >= CONTEST_MAX_ENTRIES ? (
                  <p className="text-slate-400 text-sm">
                    You&apos;ve used all {CONTEST_MAX_ENTRIES} entries for this contest.
                  </p>
                ) : contestEnded ? (
                  <p className="text-slate-400 text-sm">
                    This contest has ended.
                  </p>
                ) : null}
              </div>
            )}
          </>
        ) : isProofBasedCampaign ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="min-h-[50vh] flex flex-col"
          >
            {/* Offered: premium offer page */}
            {campaign.status === "offered" && (
              <SMPanelOfferPage
                campaign={campaign}
                onAccept={(amount) => onAccept(amount)}
                onDecline={onDecline}
                currency={currency}
              />
            )}

            {/* Accepted: Task instructions + proof upload */}
            {campaign.status === "accepted" && (
              <div className="max-w-2xl mx-auto w-full">
                {/* Compensation card */}
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.1 }}
                  className="relative mb-8"
                >
                  <div className="absolute inset-0 bg-gradient-to-r from-emerald-500/10 via-[#0ea5e9]/10 to-purple-500/10 rounded-2xl blur-xl" />
                  <div className="relative bg-[#0D0D0D] border border-white/[0.08] rounded-2xl p-8 sm:p-10">
                    <div className="text-center">
                      <div className="text-xs text-slate-500 uppercase tracking-widest mb-3">
                        Compensation
                      </div>
                      <div className="text-5xl sm:text-6xl font-bold text-white mb-2 tracking-tight">
                        {formatCurrency(campaign.compensation ?? 0, currency)}
                      </div>
                      <div className="mt-3 inline-flex items-center px-2.5 py-1 rounded-lg bg-white/[0.06] border border-white/[0.08] text-xs font-medium text-slate-300 capitalize">
                        {campaign.smPanelActivityType?.replace(/_/g, " ") ?? "Task"}
                      </div>
                    </div>
                  </div>
                </motion.div>

                {/* Task Instructions */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                  className="mb-8"
                >
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-1 h-4 bg-[#0ea5e9] rounded-full" />
                    <h2 className="text-sm font-semibold text-white uppercase tracking-widest">
                      Task Instructions
                    </h2>
                  </div>
                  <div className="space-y-3">
                    <div className="bg-[#0D0D0D] border border-white/[0.08] rounded-xl p-4 flex gap-4 hover:border-white/[0.12] transition-all">
                      <div className="w-6 h-6 rounded-md bg-[#0ea5e9]/10 border border-[#0ea5e9]/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <FileText className="w-3.5 h-3.5 text-[#0ea5e9]" />
                      </div>
                      <div>
                        <p className="text-sm text-white font-medium">Task Type</p>
                        <p className="text-sm text-slate-400 mt-0.5 capitalize">
                          {campaign.smPanelActivityType?.replace(/_/g, " ") ?? "Complete the task"}
                        </p>
                      </div>
                    </div>
                    {campaign.deliverable && (
                      <div className="bg-[#0D0D0D] border border-white/[0.08] rounded-xl p-4 flex gap-4 hover:border-white/[0.12] transition-all">
                        <div className="w-6 h-6 rounded-md bg-[#0ea5e9]/10 border border-[#0ea5e9]/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <FileText className="w-3.5 h-3.5 text-[#0ea5e9]" />
                        </div>
                        <div>
                          <p className="text-sm text-white font-medium">Instructions</p>
                          <p className="text-sm text-slate-300 mt-1 whitespace-pre-wrap leading-relaxed">
                            {campaign.deliverable}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </motion.div>

                {/* Proof Required info */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 }}
                  className="mb-8 rounded-xl bg-[#0ea5e9]/5 border border-[#0ea5e9]/20 p-5"
                >
                  <div className="flex items-center gap-2 mb-3">
                    <CheckCircle2 className="w-4 h-4 text-[#0ea5e9]" />
                    <h2 className="text-sm font-semibold text-white">Proof Required</h2>
                  </div>
                  <p className="text-sm text-slate-400 mb-2">
                    Upload a screenshot showing you completed the task. For example:
                  </p>
                  <ul className="text-sm text-slate-400 space-y-1.5 list-disc list-inside">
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
                    {(campaign.smPanelActivityType === "share" || campaign.smPanelActivityType === "repost") && (
                      <>
                        <li>Repost/share confirmation or the reposted content is visible</li>
                        <li>Original post reference is shown</li>
                        <li>Your account is performing the {campaign.smPanelActivityType}</li>
                      </>
                    )}
                    {!["like", "comment", "share", "repost"].includes(campaign.smPanelActivityType || "") && (
                      <li>Clear proof showing the completed {campaign.smPanelActivityType?.replace(/_/g, " ") ?? "task"}</li>
                    )}
                  </ul>
                </motion.div>

                {campaign.sourceCampaignId && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.35 }}
                    className="mb-8 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4"
                  >
                    <p className="text-sm text-slate-300">
                      <span className="font-medium text-emerald-400">Linked to DTTracker</span>{" "}
                      (activation ID:{" "}
                      <code className="text-slate-400 font-mono text-xs">{campaign.sourceCampaignId}</code>).
                      Your submission will sync to the sm panel.
                    </p>
                  </motion.div>
                )}

                {/* Upload Form */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 }}
                  className="mb-8"
                >
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-1 h-4 bg-emerald-500 rounded-full" />
                    <h2 className="text-sm font-semibold text-white uppercase tracking-widest">
                      Submit your proof
                    </h2>
                  </div>

                  <div className="bg-[#0D0D0D] border border-white/[0.08] rounded-xl p-6 space-y-6">
                    {isStoryActivity && (
                      <div>
                        <label className="block text-sm font-medium text-white mb-2">
                          Story link
                        </label>
                        <input
                          type="url"
                          value={smStoryUrl}
                          onChange={(e) => setSmStoryUrl(e.target.value.trim())}
                          placeholder="https://..."
                          className="w-full px-4 py-3 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white placeholder:text-slate-500 focus:border-[#0ea5e9] focus:outline-none transition-colors"
                        />
                        <p className="mt-2 text-xs text-slate-500">
                          Paste the link to your story post.
                        </p>
                      </div>
                    )}
                    <div>
                      <label className="block text-sm font-medium text-white mb-2">
                        Screenshot {isStoryActivity && <span className="text-slate-500">(optional)</span>}
                      </label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          setSmProofFile(e.target.files?.[0] || null)
                        }
                        className="w-full px-4 py-3 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-white file:text-black file:text-sm file:font-medium hover:file:bg-white/90 transition-colors"
                      />
                      <p className="mt-2 text-xs text-slate-500">
                        {isStoryActivity
                          ? "Optional: upload a screenshot of the story."
                          : "Upload a clear screenshot showing the completed task."}
                      </p>
                    </div>
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.5 }}
                >
                  <Button
                    variant="primary"
                    disabled={
                      smSubmitting ||
                      (!smProofFile && !(isStoryActivity && smStoryUrl))
                    }
                    onClick={async () => {
                      const hasScreenshot = !!smProofFile;
                      const hasStoryLink = isStoryActivity && !!smStoryUrl;
                      if (!hasScreenshot && !hasStoryLink) {
                        toast.error(
                          isStoryActivity
                            ? "Please enter your story link or upload a screenshot"
                            : "Please select a screenshot to upload",
                          {
                            description: isStoryActivity
                              ? "Story posts can be shared via link."
                              : "Upload a screenshot showing proof of task completion",
                          }
                        );
                        return;
                      }

                      if (!onSmPanelSubmit) return;

                      if (smProofFile && !smProofFile.type.startsWith("image/")) {
                        toast.error("Please upload an image file", {
                          description: "Accepted formats: JPG, PNG, WebP",
                        });
                        return;
                      }

                      if (smProofFile) {
                        const maxSize = 10 * 1024 * 1024; // 10MB
                        if (smProofFile.size > maxSize) {
                          toast.error("Image file is too large", {
                            description: "Maximum file size is 10MB",
                          });
                          return;
                        }
                      }

                      setSmSubmitting(true);
                      try {
                        await onSmPanelSubmit(
                          smProofFile ?? undefined,
                          smStoryUrl || undefined
                        );
                      } finally {
                        setSmSubmitting(false);
                      }
                    }}
                  >
                    {smSubmitting ? "Submitting…" : "Submit Proof"}
                  </Button>
                </motion.div>
              </div>
            )}

            {/* Submitted: Under review */}
            {(campaign.status === "posted_submitted" ||
              campaign.status === "submitted") && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="max-w-2xl mx-auto w-full"
              >
                <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-6">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center">
                      <Clock className="w-5 h-5 text-amber-400" />
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-white">
                        Under Review
                      </h3>
                      <p className="text-xs text-slate-400">
                        {campaign.smVerificationStatus === "needs_review"
                          ? "An admin will review shortly."
                          : "Verification is pending."}
                      </p>
                    </div>
                  </div>
                  <p className="text-sm text-slate-400">
                    Your proof has been submitted and is being reviewed. You'll be notified once the review is complete.
                  </p>
                </div>
                {(campaign.proofAssetUrl || campaign.proofLink) && (
                  <div className="mt-4 space-y-4">
                    {campaign.proofAssetUrl && (
                      <div className="bg-[#0D0D0D] border border-white/[0.08] rounded-xl p-4">
                        <p className="text-xs text-slate-500 font-medium uppercase tracking-widest mb-3">
                          Your submitted screenshot
                        </p>
                        <img
                          src={campaign.proofAssetUrl}
                          alt="Proof screenshot"
                          className="max-w-full max-h-48 rounded-lg border border-white/[0.06]"
                        />
                      </div>
                    )}
                    {campaign.proofLink && (
                      <div className="bg-[#0D0D0D] border border-white/[0.08] rounded-xl p-4">
                        <p className="text-xs text-slate-500 font-medium uppercase tracking-widest mb-3">
                          Your story link
                        </p>
                        <a
                          href={campaign.proofLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm text-[#0ea5e9] hover:underline break-all"
                        >
                          {campaign.proofLink}
                        </a>
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            )}

            {/* Verified / Paid */}
            {(campaign.status === "posted_verified" ||
              campaign.status === "paid" ||
              campaign.smVerificationStatus === "verified") && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="max-w-2xl mx-auto w-full"
              >
                <div className="relative mb-6">
                  <div className="absolute inset-0 bg-gradient-to-r from-emerald-500/10 via-emerald-500/5 to-[#0ea5e9]/10 rounded-2xl blur-xl" />
                  <div className="relative rounded-2xl border border-emerald-500/20 bg-[#0D0D0D] p-8">
                    <div className="text-center">
                      <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 flex items-center justify-center mx-auto mb-4">
                        <CheckCircle2 className="w-7 h-7 text-emerald-400" />
                      </div>
                      <h3 className="text-xl font-bold text-white mb-2">
                        {campaign.status === "paid" ? "Paid" : "Verified"}
                      </h3>
                      <p className="text-sm text-slate-400">
                        {campaign.status === "paid"
                          ? `Your task has been verified and ${formatCurrency(
                              Math.round((campaign.rate ?? campaign.compensation ?? 0) * 0.98),
                              currency,
                            )} has been credited to your wallet.`
                          : "Your task has been verified. Payment will be processed."}
                      </p>
                    </div>
                  </div>
                </div>
                {campaign.proofAssetUrl && (
                  <div className="bg-[#0D0D0D] border border-white/[0.08] rounded-xl p-4">
                    <p className="text-xs text-slate-500 font-medium uppercase tracking-widest mb-3">
                      Your proof
                    </p>
                    <img
                      src={campaign.proofAssetUrl}
                      alt="Proof"
                      className="max-w-full max-h-40 rounded-lg border border-white/[0.06]"
                    />
                  </div>
                )}
              </motion.div>
            )}

            {/* Rejected */}
            {campaign.smVerificationStatus === "rejected" && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="max-w-2xl mx-auto w-full"
              >
                <div className="rounded-2xl border border-red-500/20 bg-[#0D0D0D] p-8">
                  <div className="text-center">
                    <div className="w-14 h-14 rounded-2xl bg-red-500/10 flex items-center justify-center mx-auto mb-4">
                      <XCircle className="w-7 h-7 text-red-400" />
                    </div>
                    <h3 className="text-xl font-bold text-white mb-2">
                      Rejected
                    </h3>
                    <p className="text-sm text-slate-400">
                      Your proof was not accepted. Please contact support if you
                      believe this is an error.
                    </p>
                  </div>
                </div>
              </motion.div>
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
