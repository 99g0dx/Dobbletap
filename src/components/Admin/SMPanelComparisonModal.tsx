import React, { useEffect, useState } from "react";
import {
  X,
  ExternalLink,
  Shield,
  FileText,
  AlertTriangle,
  CheckSquare,
  ImageIcon,
} from "lucide-react";
import { supabase } from "../../utils/supabase/client";
import { toast } from "sonner";
import { motion } from "motion/react";

interface SMPanelSubmission {
  id: string;
  creator_id: string;
  campaign_id: string;
  status: string;
  created_at: string;
  sm_verification_status: string | null;
  screenshot_authenticity_score: number | null;
  admin_review_notes: string | null;
  proof_asset_url: string | null;
  campaigns?: {
    campaign_id: string;
    brand: string;
    title: string;
    deliverable: string | null;
    sm_panel_activity_type: string;
  };
}

interface SMPanelComparisonModalProps {
  creatorCampaignId: string;
  onClose: () => void;
  onUpdate: () => void;
}

// Task-specific verification checklists
const TASK_CHECKLISTS: Record<string, string[]> = {
  like: [
    "Like button/heart is filled or colored (indicating liked)",
    "Post is visible in the screenshot",
    "Creator's account name is visible",
    "Timestamp shows recent activity",
  ],
  comment: [
    "Comment is visible on the post",
    "Creator's username matches expected account",
    "Comment content is appropriate and relevant",
    "Timestamp is recent",
  ],
  share: [
    "Share dialog or confirmation is visible",
    "Original post reference is shown",
    "Account performing the share is verified",
  ],
  repost: [
    "Repost dialog or confirmation is visible",
    "Original post is referenced",
    "Creator's account is shown",
  ],
  instagram_reel: [
    "Reel video has been uploaded to account",
    "Caption or description matches requirements",
    "Account is verified as creator's",
    "Post is public and accessible",
  ],
  tiktok_video: [
    "Video has been uploaded to TikTok",
    "Caption includes required elements",
    "Account is verified as creator's",
    "Video is public and accessible",
  ],
  instagram_story: [
    "Story has been posted to account",
    "Story is visible (or screenshot shows it was)",
    "Timestamp is within 24 hours",
    "Account is verified as creator's",
  ],
  tiktok_story: [
    "Story has been posted to TikTok",
    "Story is visible (or screenshot shows it was)",
    "Timestamp is within 24 hours",
    "Account is verified as creator's",
  ],
  follow: [
    "Follow button shows 'Following' or equivalent",
    "Target account is visible",
    "Creator's account is verified",
  ],
};

export const SMPanelComparisonModal: React.FC<SMPanelComparisonModalProps> = ({
  creatorCampaignId,
  onClose,
  onUpdate,
}) => {
  const [submission, setSubmission] = useState<SMPanelSubmission | null>(null);
  const [loading, setLoading] = useState(true);
  const [reviewNotes, setReviewNotes] = useState("");
  const [updating, setUpdating] = useState(false);
  const [viewingFullImage, setViewingFullImage] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        // Fetch creator campaign (SM panel submission) with campaign details
        const { data: submissionData, error: submissionError } = await supabase
          .from("creator_campaigns")
          .select(
            `
            *,
            campaigns:campaign_id (
              campaign_id,
              brand,
              title,
              deliverable,
              sm_panel_activity_type
            )
          `
          )
          .eq("id", creatorCampaignId)
          .single();

        if (submissionError) throw submissionError;

        // Transform campaign data (handle array or object)
        const campaign = Array.isArray(submissionData.campaigns)
          ? submissionData.campaigns[0]
          : submissionData.campaigns;

        setSubmission({
          ...submissionData,
          campaigns: campaign,
        });

        // Pre-fill existing review notes
        if (submissionData.admin_review_notes) {
          setReviewNotes(submissionData.admin_review_notes);
        }
      } catch (error) {
        console.error("Failed to fetch submission data:", error);
        toast.error("Failed to load submission details");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [creatorCampaignId]);

  const handleReview = async (status: "verified" | "rejected") => {
    setUpdating(true);
    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session?.access_token) {
        toast.error("Not authenticated");
        return;
      }

      const ADMIN_FUNCTION_BASE = `${
        import.meta.env.VITE_SUPABASE_URL
      }/functions/v1/make-server-8061e72e`;
      const ADMIN_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? "";

      const response = await fetch(
        `${ADMIN_FUNCTION_BASE}/admin/sm-panel/${creatorCampaignId}/review`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${data.session.access_token}`,
            apikey: ADMIN_ANON_KEY,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            status,
            notes: reviewNotes.trim() || undefined,
          }),
        }
      );

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Failed to update");
      }

      toast.success(
        `Submission ${status === "verified" ? "verified" : "rejected"}`
      );
      onUpdate();
      onClose();
    } catch (error) {
      console.error("Review error:", error);
      toast.error(error instanceof Error ? error.message : "Failed to update");
    } finally {
      setUpdating(false);
    }
  };

  const getTaskTypeLabel = (type: string) => {
    return type
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  const getTaskChecklist = (taskType: string) => {
    return (
      TASK_CHECKLISTS[taskType] || [
        "Screenshot shows task completion",
        "Account is verified",
        "Content is appropriate",
      ]
    );
  };

  const getAuthenticityScoreColor = (score: number | null) => {
    if (score === null) return "text-slate-400";
    if (score >= 70) return "text-emerald-400";
    if (score >= 50) return "text-amber-400";
    return "text-red-400";
  };

  const getAuthenticityScoreBg = (score: number | null) => {
    if (score === null) return "bg-slate-500/10 border-slate-500/30";
    if (score >= 70) return "bg-emerald-500/10 border-emerald-500/30";
    if (score >= 50) return "bg-amber-500/10 border-amber-500/30";
    return "bg-red-500/10 border-red-500/30";
  };

  const taskType = submission?.campaigns?.sm_panel_activity_type || "";
  const checklist = getTaskChecklist(taskType);
  const authenticityScore = submission?.screenshot_authenticity_score;

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[120] p-4 overflow-y-auto"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          onClick={(e) => e.stopPropagation()}
          className="bg-[#0D0D0D] border border-white/10 rounded-2xl w-full max-w-[min(64rem,calc(100vw-2rem))] max-h-[min(90vh,calc(100vh-2rem))] my-auto flex flex-col overflow-hidden shrink-0"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sm-panel-review-title"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-4 sm:p-6 border-b border-white/10 flex-shrink-0">
            <div>
              <h2 id="sm-panel-review-title" className="text-xl font-semibold">SM Panel Task Review</h2>
              {submission?.campaigns && (
                <p className="text-sm text-slate-400 mt-1">
                  {submission.campaigns.brand} - {submission.campaigns.title}
                </p>
              )}
            </div>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6">
            {loading ? (
              <div className="text-center py-12 text-slate-400">
                Loading submission details...
              </div>
            ) : submission ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Left Side: Task Instructions & Checklist */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-white">
                    Verification Checklist
                  </h3>

                  {/* Task Type */}
                  <div className="bg-blue-500/10 rounded-lg p-4 border border-blue-500/30">
                    <div className="flex items-center gap-2 mb-2">
                      <CheckSquare className="w-5 h-5 text-blue-400" />
                      <strong className="text-sm text-white">Task Type</strong>
                    </div>
                    <p className="text-lg font-semibold text-blue-400">
                      {getTaskTypeLabel(taskType)}
                    </p>
                  </div>

                  {/* Verification Checklist */}
                  <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                    <strong className="text-sm text-white block mb-3">
                      What to Verify
                    </strong>
                    <ul className="space-y-2">
                      {checklist.map((item, index) => (
                        <li
                          key={index}
                          className="flex items-start gap-2 text-sm text-slate-300"
                        >
                          <span className="text-blue-400 mt-0.5">✓</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Task Instructions */}
                  {submission.campaigns?.deliverable && (
                    <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                      <div className="flex items-center gap-2 mb-2">
                        <FileText className="w-4 h-4 text-green-400" />
                        <strong className="text-sm text-white">
                          Task Instructions
                        </strong>
                      </div>
                      <p className="text-sm text-slate-300 whitespace-pre-wrap">
                        {submission.campaigns.deliverable}
                      </p>
                    </div>
                  )}

                  {/* Authenticity Score */}
                  <div
                    className={`rounded-lg p-4 border ${getAuthenticityScoreBg(
                      authenticityScore
                    )}`}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <Shield className="w-4 h-4" />
                      <strong className="text-sm text-white">
                        Screenshot Authenticity
                      </strong>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-300">Score:</span>
                      <span
                        className={`text-2xl font-bold ${getAuthenticityScoreColor(
                          authenticityScore
                        )}`}
                      >
                        {authenticityScore !== null
                          ? `${Math.round(authenticityScore)}%`
                          : "N/A"}
                      </span>
                    </div>
                    {authenticityScore !== null && authenticityScore < 50 && (
                      <div className="mt-3 pt-3 border-t border-white/10 flex items-start gap-2 text-xs text-red-400">
                        <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                        <span>
                          Low authenticity score - requires careful review for
                          potential manipulation
                        </span>
                      </div>
                    )}
                    {authenticityScore !== null && authenticityScore >= 70 && (
                      <p className="text-xs text-slate-400 mt-2">
                        High confidence - likely authentic screenshot
                      </p>
                    )}
                  </div>
                </div>

                {/* Right Side: Screenshot */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-white">
                    Submitted Screenshot
                  </h3>

                  {submission.proof_asset_url ? (
                    <div className="space-y-3">
                      <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                        <div
                          className="relative cursor-pointer group"
                          onClick={() => setViewingFullImage(true)}
                        >
                          <img
                            src={submission.proof_asset_url}
                            alt="Proof screenshot"
                            className="w-full rounded-lg border border-white/20 transition-opacity group-hover:opacity-80"
                          />
                          <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                            <div className="bg-black/60 px-4 py-2 rounded-lg text-sm text-white">
                              Click to view full size
                            </div>
                          </div>
                        </div>
                      </div>

                      <a
                        href={submission.proof_asset_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm text-[#0ea5e9] hover:underline"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Open in New Tab
                      </a>

                      <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                        <strong className="text-sm text-white block mb-2">
                          Submission Details
                        </strong>
                        <div className="space-y-1 text-sm text-slate-300">
                          <p>
                            <span className="text-slate-400">Status:</span>{" "}
                            <span className="capitalize">
                              {submission.sm_verification_status?.replace(
                                /_/g,
                                " "
                              ) || "Pending"}
                            </span>
                          </p>
                          <p>
                            <span className="text-slate-400">Submitted:</span>{" "}
                            {new Date(submission.created_at).toLocaleString()}
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-white/5 rounded-lg p-12 border border-white/10 text-center">
                      <ImageIcon className="w-12 h-12 mx-auto mb-4 text-slate-600" />
                      <p className="text-slate-400">No screenshot provided</p>
                      <p className="text-sm text-slate-500 mt-2">
                        Creator has not uploaded proof for this task
                      </p>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="text-center py-12 text-slate-400">
                Submission not found
              </div>
            )}
          </div>

          {/* Footer: Review Notes and Actions */}
          {submission && (
            <div className="border-t border-white/10 p-4 sm:p-6 space-y-4 flex-shrink-0">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Review Notes
                </label>
                <textarea
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="Add notes about this review decision..."
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                  rows={3}
                />
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => handleReview("verified")}
                  disabled={updating}
                  className="flex-1 px-4 py-2.5 rounded-lg bg-emerald-500/20 text-emerald-400 font-medium hover:bg-emerald-500/30 disabled:opacity-50 transition-colors"
                >
                  {updating ? "Updating..." : "Verify Task"}
                </button>
                <button
                  onClick={() => handleReview("rejected")}
                  disabled={updating}
                  className="flex-1 px-4 py-2.5 rounded-lg bg-red-500/20 text-red-400 font-medium hover:bg-red-500/30 disabled:opacity-50 transition-colors"
                >
                  {updating ? "Updating..." : "Reject Task"}
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </motion.div>

      {/* Full Image Viewer */}
      {viewingFullImage && submission?.proof_asset_url && (
        <div
          className="fixed inset-0 bg-black/90 backdrop-blur-sm flex items-center justify-center z-[130] p-4"
          onClick={() => setViewingFullImage(false)}
        >
          <div className="max-w-7xl w-full max-h-[95vh] flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white">
                Full Screenshot
              </h3>
              <button
                onClick={() => setViewingFullImage(false)}
                className="p-2 text-slate-400 hover:text-white rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-auto">
              <img
                src={submission.proof_asset_url}
                alt="Proof screenshot full size"
                className="max-w-full max-h-full mx-auto rounded-lg"
                onClick={(e) => e.stopPropagation()}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};
