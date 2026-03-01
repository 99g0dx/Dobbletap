import React, { useEffect, useState } from "react";
import {
  X,
  Check,
  XCircle,
  Music,
  Hash,
  FileText,
  ExternalLink,
  Eye,
  Heart,
  AlertCircle,
} from "lucide-react";
import { supabase } from "../../utils/supabase/client";
import { toast } from "sonner";
import { motion } from "motion/react";

interface ContestEntry {
  id: string;
  campaign_id: string;
  creator_id: string;
  post_url: string;
  note: string | null;
  status: string;
  engagement_likes: number | null;
  engagement_views: number | null;
  rank: number | null;
  created_at: string;
  verification_status: string | null;
  sound_verified: boolean | null;
  sound_verification_method: string | null;
  brief_compliance_status: string | null;
  engagement_verified: boolean | null;
  admin_review_notes: string | null;
  campaigns?: {
    campaign_id: string;
    brand: string;
    title: string;
    platform: string;
    deliverable: string | null;
    contest_rules: any;
  };
}

interface VerificationResult {
  id: string;
  verification_type: string;
  status: string;
  confidence_score: number | null;
  details_json: any;
}

interface ContestComparisonModalProps {
  entryId: string;
  onClose: () => void;
  onUpdate: () => void;
}

export const ContestComparisonModal: React.FC<ContestComparisonModalProps> = ({
  entryId,
  onClose,
  onUpdate,
}) => {
  const [entry, setEntry] = useState<ContestEntry | null>(null);
  const [verificationResults, setVerificationResults] = useState<
    VerificationResult[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [reviewNotes, setReviewNotes] = useState("");
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        console.log('[ContestModal] Fetching entry:', entryId);

        // Fetch contest entry with campaign details
        const { data: entryData, error: entryError } = await supabase
          .from("contest_entries")
          .select(
            `
            *,
            campaigns:campaign_id (
              campaign_id,
              brand,
              title,
              platform,
              deliverable,
              contest_rules
            )
          `
          )
          .eq("id", entryId)
          .single();

        console.log('[ContestModal] Entry data:', entryData, 'Error:', entryError);

        if (entryError) {
          console.error('[ContestModal] Supabase error:', entryError);
          throw entryError;
        }

        if (!entryData) {
          throw new Error('No entry data returned');
        }

        // Transform campaign data (handle array or object)
        const campaign = Array.isArray(entryData.campaigns)
          ? entryData.campaigns[0]
          : entryData.campaigns;

        console.log('[ContestModal] Campaign data:', campaign);

        setEntry({
          ...entryData,
          campaigns: campaign,
        });

        // Fetch verification results
        const { data: resultsData, error: resultsError } = await supabase
          .from("contest_entry_verification_results")
          .select("*")
          .eq("contest_entry_id", entryId)
          .order("created_at", { ascending: false });

        if (resultsError) {
          console.warn('[ContestModal] Verification results error:', resultsError);
        }

        console.log('[ContestModal] Verification results:', resultsData);
        setVerificationResults(resultsData || []);

        // Pre-fill existing review notes
        if (entryData.admin_review_notes) {
          setReviewNotes(entryData.admin_review_notes);
        }
      } catch (error) {
        console.error("[ContestModal] Failed to fetch entry data:", error);
        toast.error(
          error instanceof Error
            ? `Failed to load: ${error.message}`
            : "Failed to load entry details"
        );
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [entryId]);

  const handleReview = async (status: "approved" | "rejected") => {
    console.log(`[ContestModal] handleReview called: entryId=${entryId}, status=${status}`);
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

      console.log(`[ContestModal] POSTing to ${ADMIN_FUNCTION_BASE}/admin/contest-entries/${entryId}/review`);
      const response = await fetch(
        `${ADMIN_FUNCTION_BASE}/admin/contest-entries/${entryId}/review`,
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
      console.log(`[ContestModal] Review response status=${response.status}, result=`, result);
      if (!response.ok) {
        throw new Error(result.error || "Failed to update");
      }

      toast.success(`Entry ${status === "approved" ? "approved" : "rejected"}`);

      // Show DTTracker sync feedback
      if (result.syncedToDTTracker === true) {
        toast.success("Synced to DTTracker");
      } else if (result.syncedToDTTracker === false && result.syncError) {
        console.warn("[ContestModal] DTTracker sync failed:", result.syncError);
        toast.warning(`DTTracker sync failed: ${result.syncError}`, { duration: 6000 });
      }
      if (result.warnings?.length) {
        result.warnings.forEach((w: string) => toast.warning(w, { duration: 6000 }));
      }

      onUpdate();
      onClose();
    } catch (error) {
      console.error("Review error:", error);
      toast.error(error instanceof Error ? error.message : "Failed to update");
    } finally {
      setUpdating(false);
    }
  };

  const getVerificationResult = (type: string) => {
    return verificationResults.find((r) => r.verification_type === type);
  };

  const soundResult = getVerificationResult("sound");
  const briefResult = getVerificationResult("brief");
  const engagementResult = getVerificationResult("engagement");

  const contestRules = entry?.campaigns?.contest_rules || {};
  const requiredSound = contestRules.must_use_sound;
  const requiredHashtags = contestRules.hashtags_optional || [];

  return (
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
        className="bg-[#0D0D0D] border border-white/10 rounded-2xl max-w-6xl w-full max-h-[90vh] overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-white/10">
          <div>
            <h2 className="text-xl font-semibold">Contest Entry Review</h2>
            {entry?.campaigns && (
              <p className="text-sm text-slate-400 mt-1">
                {entry.campaigns.brand} - {entry.campaigns.title}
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
        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="text-center py-12 text-slate-400">
              Loading entry details...
            </div>
          ) : entry ? (
            <div className="grid grid-cols-2 gap-6">
              {/* Left Side: Campaign Requirements */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-white">
                  Campaign Requirements
                </h3>

                {/* Platform */}
                {entry.campaigns?.platform && (
                  <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                    <div className="flex items-center gap-2 mb-2">
                      <FileText className="w-4 h-4 text-blue-400" />
                      <strong className="text-sm text-white">Platform</strong>
                    </div>
                    <p className="text-sm text-slate-300 capitalize">
                      {entry.campaigns.platform}
                    </p>
                  </div>
                )}

                {/* Required Sound */}
                {requiredSound && (
                  <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                    <div className="flex items-center gap-2 mb-2">
                      <Music className="w-4 h-4 text-purple-400" />
                      <strong className="text-sm text-white">
                        Required Sound
                      </strong>
                    </div>
                    <p className="text-sm text-slate-300">
                      {contestRules.required_sound_name ||
                        contestRules.required_sound_id ||
                        "Specific sound required"}
                    </p>
                  </div>
                )}

                {/* Required Hashtags */}
                {requiredHashtags.length > 0 && (
                  <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                    <div className="flex items-center gap-2 mb-3">
                      <Hash className="w-4 h-4 text-blue-400" />
                      <strong className="text-sm text-white">
                        Required Hashtags
                      </strong>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {requiredHashtags.map((tag: string) => (
                        <span
                          key={tag}
                          className="px-2 py-1 rounded bg-blue-500/20 text-blue-400 text-xs border border-blue-500/30"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Content Brief */}
                {entry.campaigns?.deliverable && (
                  <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                    <div className="flex items-center gap-2 mb-2">
                      <FileText className="w-4 h-4 text-green-400" />
                      <strong className="text-sm text-white">
                        Content Brief
                      </strong>
                    </div>
                    <p className="text-sm text-slate-300 whitespace-pre-wrap">
                      {entry.campaigns.deliverable}
                    </p>
                  </div>
                )}
              </div>

              {/* Right Side: Creator Submission */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-white">
                  Creator Submission
                </h3>

                {/* Post URL */}
                <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                  <strong className="text-sm text-white block mb-2">
                    Post URL
                  </strong>
                  <a
                    href={entry.post_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm text-[#0ea5e9] hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    View Post on {entry.campaigns?.platform}
                  </a>
                </div>

                {/* Sound Verification */}
                {soundResult && (
                  <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                    <div className="flex items-center justify-between mb-3">
                      <strong className="text-sm text-white">
                        Sound Verification
                      </strong>
                      {entry.sound_verified ? (
                        <div className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-500/20 text-emerald-400 text-xs border border-emerald-500/30">
                          <Check className="w-3 h-3" />
                          Verified
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1 px-2 py-1 rounded bg-red-500/20 text-red-400 text-xs border border-red-500/30">
                          <XCircle className="w-3 h-3" />
                          Not Verified
                        </div>
                      )}
                    </div>
                    {soundResult.details_json && (
                      <div className="space-y-1 text-sm">
                        <p className="text-slate-300">
                          <span className="text-slate-400">Detected:</span>{" "}
                          {soundResult.details_json.soundName || "N/A"}
                        </p>
                        {soundResult.confidence_score !== null && (
                          <p className="text-slate-300">
                            <span className="text-slate-400">Confidence:</span>{" "}
                            {Math.round(soundResult.confidence_score)}%
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Hashtag Compliance */}
                {briefResult && (
                  <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                    <div className="flex items-center justify-between mb-3">
                      <strong className="text-sm text-white">
                        Hashtag Compliance
                      </strong>
                      <span
                        className={`px-2 py-1 rounded text-xs border ${
                          entry.brief_compliance_status === "compliant"
                            ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30"
                            : entry.brief_compliance_status === "non_compliant"
                            ? "bg-red-500/20 text-red-400 border-red-500/30"
                            : "bg-amber-500/20 text-amber-400 border-amber-500/30"
                        }`}
                      >
                        {entry.brief_compliance_status?.replace(/_/g, " ") ||
                          "pending"}
                      </span>
                    </div>
                    {briefResult.details_json && (
                      <div className="space-y-2">
                        {briefResult.details_json.complianceItems?.map(
                          (item: string, i: number) => (
                            <div
                              key={i}
                              className="flex items-start gap-2 text-sm text-emerald-400"
                            >
                              <Check className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                              <span>{item}</span>
                            </div>
                          )
                        )}
                        {briefResult.details_json.violations?.map(
                          (violation: string, i: number) => (
                            <div
                              key={i}
                              className="flex items-start gap-2 text-sm text-red-400"
                            >
                              <XCircle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                              <span>{violation}</span>
                            </div>
                          )
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Engagement Metrics */}
                <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                  <strong className="text-sm text-white block mb-3">
                    Engagement Metrics
                  </strong>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex items-center gap-2">
                      <Eye className="w-4 h-4 text-blue-400" />
                      <div>
                        <p className="text-xs text-slate-400">Views</p>
                        <p className="text-sm font-semibold text-white">
                          {entry.engagement_views?.toLocaleString() || "N/A"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Heart className="w-4 h-4 text-red-400" />
                      <div>
                        <p className="text-xs text-slate-400">Likes</p>
                        <p className="text-sm font-semibold text-white">
                          {entry.engagement_likes?.toLocaleString() || "N/A"}
                        </p>
                      </div>
                    </div>
                  </div>
                  {engagementResult && engagementResult.confidence_score != null && (
                    <div className="mt-3 pt-3 border-t border-white/10">
                      <p className="text-xs text-slate-400">
                        Verification Confidence:{" "}
                        {Math.round(engagementResult.confidence_score)}%
                      </p>
                    </div>
                  )}
                </div>

                {/* Overall Status */}
                <div
                  className={`rounded-lg p-4 border ${
                    entry.verification_status === "approved"
                      ? "bg-emerald-500/10 border-emerald-500/30"
                      : entry.verification_status === "rejected"
                      ? "bg-red-500/10 border-red-500/30"
                      : "bg-amber-500/10 border-amber-500/30"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4" />
                    <strong className="text-sm">Overall Status</strong>
                  </div>
                  <p className="text-sm mt-2 capitalize">
                    {entry.verification_status?.replace(/_/g, " ") || "Pending Review"}
                  </p>
                  {entry.created_at && (
                    <p className="text-xs text-slate-400 mt-1">
                      Submitted: {new Date(entry.created_at).toLocaleString()}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-12 text-slate-400">
              Entry not found
            </div>
          )}
        </div>

        {/* Footer: Review Notes and Actions */}
        {entry && (
          <div className="border-t border-white/10 p-6 space-y-4">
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
                onClick={() => handleReview("approved")}
                disabled={updating}
                className="flex-1 px-4 py-2.5 rounded-lg bg-emerald-500/20 text-emerald-400 font-medium hover:bg-emerald-500/30 disabled:opacity-50 transition-colors"
              >
                {updating ? "Updating..." : "Approve Entry"}
              </button>
              <button
                onClick={() => handleReview("rejected")}
                disabled={updating}
                className="flex-1 px-4 py-2.5 rounded-lg bg-red-500/20 text-red-400 font-medium hover:bg-red-500/30 disabled:opacity-50 transition-colors"
              >
                {updating ? "Updating..." : "Reject Entry"}
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
};
