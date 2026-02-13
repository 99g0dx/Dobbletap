import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  CheckSquare,
  ExternalLink,
  Check,
  XCircle,
  AlertTriangle,
  Filter,
  X,
  Shield,
  Image as ImageIcon,
  ArrowLeft,
} from "lucide-react";
import { supabase } from "../../utils/supabase/client";
import { toast } from "sonner";
import { motion, AnimatePresence } from "motion/react";
import { SMPanelComparisonModal } from "./SMPanelComparisonModal";
import { CampaignListView } from "./CampaignListView";

interface SMPanelSubmission {
  id: string;
  creator_id: string;
  campaign_id: string;
  status: string;
  created_at: string;
  sm_verification_status: string | null;
  task_completed_verified: boolean | null;
  task_verification_method: string | null;
  screenshot_verified: boolean | null;
  screenshot_authenticity_score: number | null;
  screenshot_verification_method: string | null;
  admin_reviewed_at: string | null;
  admin_review_notes: string | null;
  last_verified_at: string | null;
  proof_asset_url: string | null;
  campaign_title?: string;
  campaign_brand?: string;
  sm_panel_activity_type?: string;
  creator_name?: string;
  creator_email?: string;
}

interface Filters {
  verification_status: string[];
  campaign_id: string;
  task_type: string;
  screenshot_verified: string | null;
  task_completed_verified: string | null;
  suspicious: boolean | null;
  date_from: string;
  date_to: string;
}

const ADMIN_FUNCTION_BASE = `${
  import.meta.env.VITE_SUPABASE_URL
}/functions/v1/make-server-8061e72e`;
const ADMIN_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? "";

export const SMPanelReviewPanel: React.FC = () => {
  const [selectedCampaign, setSelectedCampaign] = useState<{
    id: string;
    title: string;
    brand: string;
  } | null>(null);
  const [submissions, setSubmissions] = useState<SMPanelSubmission[]>([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<Filters>({
    verification_status: [],
    campaign_id: "",
    task_type: "",
    screenshot_verified: null,
    task_completed_verified: null,
    suspicious: null,
    date_from: "",
    date_to: "",
  });
  const [showFilters, setShowFilters] = useState(false);
  const [sortBy, setSortBy] = useState<{ field: string; dir: "asc" | "desc" }>({
    field: "created_at",
    dir: "desc",
  });
  const [selectedSubmissions, setSelectedSubmissions] = useState<Set<string>>(
    new Set()
  );
  const [reviewingSubmission, setReviewingSubmission] = useState<string | null>(
    null
  );
  const [viewingScreenshot, setViewingScreenshot] = useState<string | null>(
    null
  );
  const [updating, setUpdating] = useState(false);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchSubmissions = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session?.access_token) {
        toast.error("Not authenticated");
        return;
      }

      // Build query params
      const params = new URLSearchParams();
      if (filters.verification_status.length > 0) {
        params.append("status", filters.verification_status.join(","));
      }
      if (selectedCampaign) {
        params.append("campaign_id", selectedCampaign.id);
      } else if (filters.campaign_id) {
        params.append("campaign_id", filters.campaign_id);
      }
      if (filters.task_type) {
        params.append("task_type", filters.task_type);
      }
      if (filters.screenshot_verified !== null) {
        params.append("screenshot_verified", filters.screenshot_verified);
      }
      if (filters.task_completed_verified !== null) {
        params.append("task_completed_verified", filters.task_completed_verified);
      }
      if (filters.suspicious !== null) {
        params.append("suspicious", filters.suspicious ? "true" : "false");
      }
      if (filters.date_from) {
        params.append("date_from", filters.date_from);
      }
      if (filters.date_to) {
        params.append("date_to", filters.date_to);
      }
      params.append("sort_by", sortBy.field);
      params.append("sort_dir", sortBy.dir);

      const response = await fetch(
        `${ADMIN_FUNCTION_BASE}/admin/sm-panel-submissions?${params.toString()}`,
        {
          headers: {
            Authorization: `Bearer ${data.session.access_token}`,
            apikey: ADMIN_ANON_KEY,
            "Content-Type": "application/json",
          },
        }
      );

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Failed to fetch submissions");
      }

      const formattedSubmissions: SMPanelSubmission[] = (
        result.submissions || []
      ).map((row: any) => {
        const campaign = Array.isArray(row.campaigns)
          ? row.campaigns[0]
          : row.campaigns;
        const creator = Array.isArray(row.creators)
          ? row.creators[0]
          : row.creators;
        const profile = Array.isArray(row.profiles)
          ? row.profiles[0]
          : row.profiles;

        return {
          id: row.id,
          creator_id: row.creator_id,
          campaign_id: row.campaign_id,
          status: row.status,
          created_at: row.created_at,
          sm_verification_status: row.sm_verification_status || "pending",
          task_completed_verified: row.task_completed_verified,
          task_verification_method: row.task_verification_method,
          screenshot_verified: row.screenshot_verified,
          screenshot_authenticity_score: row.screenshot_authenticity_score,
          screenshot_verification_method: row.screenshot_verification_method,
          admin_reviewed_at: row.admin_reviewed_at,
          admin_review_notes: row.admin_review_notes,
          last_verified_at: row.last_verified_at,
          proof_asset_url: row.proof_asset_url,
          campaign_title: campaign?.title,
          campaign_brand: campaign?.brand,
          sm_panel_activity_type: campaign?.sm_panel_activity_type,
          creator_name: creator?.display_name || "Creator",
          creator_email: profile?.email,
        };
      });

      setSubmissions(formattedSubmissions);
    } catch (error) {
      console.error("Failed to fetch SM panel submissions:", error);
      const message = error instanceof Error ? error.message : "Failed to load SM panel submissions";
      toast.error(message);
      setSubmissions([]);
    } finally {
      setLoading(false);
    }
  }, [filters, sortBy, selectedCampaign]);

  useEffect(() => {
    if (!selectedCampaign) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      fetchSubmissions();
    }, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [selectedCampaign, fetchSubmissions]);

  const handleReview = async (
    submissionId: string,
    status: "verified" | "rejected",
    notes?: string
  ) => {
    setUpdating(true);
    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session?.access_token) {
        toast.error("Not authenticated");
        return;
      }

      const response = await fetch(
        `${ADMIN_FUNCTION_BASE}/admin/sm-panel/${submissionId}/review`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${data.session.access_token}`,
            apikey: ADMIN_ANON_KEY,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status, notes }),
        }
      );

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Failed to update");
      }

      toast.success(
        `Submission ${status === "verified" ? "verified" : "rejected"}`
      );
      fetchSubmissions();
      setReviewingSubmission(null);
    } catch (error) {
      console.error("Review error:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to update submission"
      );
    } finally {
      setUpdating(false);
    }
  };

  const handleBulkAction = async (action: "verified" | "rejected") => {
    if (selectedSubmissions.size === 0) {
      toast.error("No submissions selected");
      return;
    }

    setUpdating(true);
    try {
      const promises = Array.from(selectedSubmissions).map((submissionId) =>
        handleReview(submissionId, action)
      );
      await Promise.all(promises);
      setSelectedSubmissions(new Set());
      toast.success(
        `Bulk ${action === "verified" ? "verification" : "rejection"} completed`
      );
    } catch (error) {
      console.error("Bulk action error:", error);
      toast.error("Some submissions failed to update");
    } finally {
      setUpdating(false);
    }
  };

  const getStatusBadge = (status: string | null) => {
    const s = status || "pending";
    const styles: Record<string, string> = {
      pending: "bg-amber-500/10 text-amber-400 border-amber-500/20",
      verified: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
      rejected: "bg-red-500/10 text-red-400 border-red-500/20",
      needs_review: "bg-orange-500/10 text-orange-400 border-orange-500/20",
      suspicious: "bg-red-500/10 text-red-400 border-red-500/20",
    };
    return styles[s] || styles.pending;
  };

  const getTaskTypeLabel = (type: string | undefined) => {
    if (!type) return "Unknown";
    return type
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  const activeFilterCount = [
    filters.verification_status.length,
    filters.campaign_id,
    filters.task_type,
    filters.screenshot_verified,
    filters.task_completed_verified,
    filters.suspicious,
    filters.date_from,
    filters.date_to,
  ].filter(Boolean).length;

  if (!selectedCampaign) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold">SM Panel Review</h2>
          <p className="text-slate-400 text-sm mt-1">
            Select an activation to review its submissions
          </p>
        </div>
        <CampaignListView
          campaignType="sm_panel"
          onSelectCampaign={(c) => setSelectedCampaign(c)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <button
            onClick={() => {
              setSelectedCampaign(null);
              setSubmissions([]);
              setSelectedSubmissions(new Set());
            }}
            className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white transition-colors mb-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Campaigns
          </button>
          <h2 className="text-2xl font-bold">{selectedCampaign.title}</h2>
          <p className="text-slate-400 text-sm mt-1">
            {selectedCampaign.brand}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {selectedSubmissions.size > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-sm text-slate-400">
                {selectedSubmissions.size} selected
              </span>
              <button
                onClick={() => handleBulkAction("verified")}
                disabled={updating}
                className="px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 text-sm font-medium hover:bg-emerald-500/30 disabled:opacity-50"
              >
                Bulk Verify
              </button>
              <button
                onClick={() => handleBulkAction("rejected")}
                disabled={updating}
                className="px-3 py-1.5 rounded-lg bg-red-500/20 text-red-400 text-sm font-medium hover:bg-red-500/30 disabled:opacity-50"
              >
                Bulk Reject
              </button>
              <button
                onClick={() => setSelectedSubmissions(new Set())}
                className="px-3 py-1.5 rounded-lg bg-white/5 text-slate-400 text-sm font-medium hover:bg-white/10"
              >
                Clear
              </button>
            </div>
          )}
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/5 border border-white/10 text-sm font-medium text-white hover:bg-white/10"
          >
            <Filter className="w-4 h-4" />
            Filters
            {activeFilterCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-blue-500/20 text-blue-400 text-xs font-semibold">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-white/5 border border-white/10 rounded-xl p-4 space-y-4"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Verification Status
                </label>
                <select
                  multiple
                  value={filters.verification_status}
                  onChange={(e) => {
                    const values = Array.from(
                      e.target.selectedOptions,
                      (opt) => opt.value
                    );
                    setFilters({ ...filters, verification_status: values });
                  }}
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white"
                  size={3}
                >
                  <option value="pending">Pending</option>
                  <option value="verified">Verified</option>
                  <option value="rejected">Rejected</option>
                  <option value="needs_review">Needs Review</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Task Type
                </label>
                <select
                  value={filters.task_type}
                  onChange={(e) =>
                    setFilters({ ...filters, task_type: e.target.value })
                  }
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white"
                >
                  <option value="">All Types</option>
                  <option value="like">Like</option>
                  <option value="comment">Comment</option>
                  <option value="share">Share</option>
                  <option value="repost">Repost</option>
                  <option value="instagram_reel">Instagram Reel</option>
                  <option value="tiktok_video">TikTok Video</option>
                  <option value="instagram_story">Instagram Story</option>
                  <option value="tiktok_story">TikTok Story</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Screenshot Verified
                </label>
                <select
                  value={filters.screenshot_verified || ""}
                  onChange={(e) =>
                    setFilters({
                      ...filters,
                      screenshot_verified: e.target.value || null,
                    })
                  }
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white"
                >
                  <option value="">All</option>
                  <option value="true">Verified</option>
                  <option value="false">Not Verified</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Task Completed
                </label>
                <select
                  value={filters.task_completed_verified || ""}
                  onChange={(e) =>
                    setFilters({
                      ...filters,
                      task_completed_verified: e.target.value || null,
                    })
                  }
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white"
                >
                  <option value="">All</option>
                  <option value="true">Verified</option>
                  <option value="false">Not Verified</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Suspicious
                </label>
                <select
                  value={
                    filters.suspicious === null
                      ? ""
                      : filters.suspicious
                      ? "true"
                      : "false"
                  }
                  onChange={(e) =>
                    setFilters({
                      ...filters,
                      suspicious:
                        e.target.value === ""
                          ? null
                          : e.target.value === "true",
                    })
                  }
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white"
                >
                  <option value="">All</option>
                  <option value="true">Suspicious Only</option>
                  <option value="false">Not Suspicious</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Date From
                </label>
                <input
                  type="date"
                  value={filters.date_from}
                  onChange={(e) =>
                    setFilters({ ...filters, date_from: e.target.value })
                  }
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Date To
                </label>
                <input
                  type="date"
                  value={filters.date_to}
                  onChange={(e) =>
                    setFilters({ ...filters, date_to: e.target.value })
                  }
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="flex items-end">
                <button
                  onClick={() =>
                    setFilters({
                      verification_status: [],
                      campaign_id: "",
                      task_type: "",
                      screenshot_verified: null,
                      task_completed_verified: null,
                      suspicious: null,
                      date_from: "",
                      date_to: "",
                    })
                  }
                  className="w-full px-4 py-2 rounded-lg bg-white/5 border border-white/10 text-sm font-medium text-white hover:bg-white/10"
                >
                  Clear Filters
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm text-slate-400">
            {submissions.length}{" "}
            {submissions.length === 1 ? "submission" : "submissions"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs text-slate-400">Sort by:</label>
          <select
            value={`${sortBy.field}-${sortBy.dir}`}
            onChange={(e) => {
              const [field, dir] = e.target.value.split("-");
              setSortBy({ field, dir: dir as "asc" | "desc" });
            }}
            className="bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white"
          >
            <option value="created_at-desc">Newest First</option>
            <option value="created_at-asc">Oldest First</option>
            <option value="sm_verification_status-asc">Status A-Z</option>
            <option value="screenshot_authenticity_score-desc">
              Highest Authenticity
            </option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-32 rounded-xl bg-white/[0.06] animate-pulse"
            />
          ))}
        </div>
      ) : submissions.length === 0 ? (
        <div className="text-center py-12 text-slate-400">
          <CheckSquare className="w-12 h-12 mx-auto mb-4 opacity-50" />
          <p>No SM panel submissions found</p>
        </div>
      ) : (
        <div className="space-y-3">
          {submissions.map((submission) => (
            <div
              key={submission.id}
              className="bg-white/5 border border-white/10 rounded-xl p-4 hover:bg-white/[0.07] transition-colors"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 space-y-2">
                  <div className="flex items-center gap-3 flex-wrap">
                    <div>
                      <span className="font-medium text-white">
                        {submission.creator_name}
                      </span>
                      <span className="text-slate-400 text-sm ml-2">
                        {submission.creator_email}
                      </span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-medium border ${getStatusBadge(
                        submission.sm_verification_status
                      )}`}
                    >
                      {submission.sm_verification_status?.replace(/_/g, " ") ||
                        "pending"}
                    </span>
                    {submission.task_completed_verified !== null && (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs ${
                          submission.task_completed_verified
                            ? "bg-emerald-500/10 text-emerald-400"
                            : "bg-red-500/10 text-red-400"
                        }`}
                      >
                        {submission.task_completed_verified ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <XCircle className="w-3 h-3" />
                        )}
                        Task
                      </span>
                    )}
                    {submission.screenshot_verified !== null && (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs ${
                          submission.screenshot_verified
                            ? "bg-emerald-500/10 text-emerald-400"
                            : "bg-red-500/10 text-red-400"
                        }`}
                      >
                        <Shield className="w-3 h-3" />
                        Screenshot
                        {submission.screenshot_authenticity_score !== null && (
                          <span className="ml-1">
                            {Math.round(
                              submission.screenshot_authenticity_score
                            )}
                            %
                          </span>
                        )}
                      </span>
                    )}
                    {submission.screenshot_authenticity_score !== null &&
                      submission.screenshot_authenticity_score < 50 && (
                        <span className="px-2 py-0.5 rounded text-xs bg-red-500/10 text-red-400 border border-red-500/20 inline-flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          Suspicious
                        </span>
                      )}
                  </div>
                  <div>
                    <span className="text-sm font-medium text-white">
                      {submission.campaign_brand} - {submission.campaign_title}
                    </span>
                    {submission.sm_panel_activity_type && (
                      <span className="text-slate-400 text-sm ml-2">
                        ({getTaskTypeLabel(submission.sm_panel_activity_type)})
                      </span>
                    )}
                  </div>
                  {submission.proof_asset_url && (
                    <button
                      onClick={() =>
                        setViewingScreenshot(submission.proof_asset_url!)
                      }
                      className="inline-flex items-center gap-1.5 text-sm text-[#0ea5e9] hover:underline"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      View Screenshot
                    </button>
                  )}
                  <div className="flex items-center gap-4 text-xs text-slate-400">
                    <span>
                      Created:{" "}
                      {new Date(submission.created_at).toLocaleDateString()}
                    </span>
                    {submission.last_verified_at && (
                      <span>
                        Verified:{" "}
                        {new Date(
                          submission.last_verified_at
                        ).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                  {submission.admin_review_notes && (
                    <div className="mt-2 p-2 bg-white/5 rounded-lg">
                      <p className="text-xs text-slate-400 mb-1">
                        Admin Notes:
                      </p>
                      <p className="text-sm text-slate-300">
                        {submission.admin_review_notes}
                      </p>
                    </div>
                  )}
                </div>
                <div className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={selectedSubmissions.has(submission.id)}
                    onChange={(e) => {
                      const newSet = new Set(selectedSubmissions);
                      if (e.target.checked) {
                        newSet.add(submission.id);
                      } else {
                        newSet.delete(submission.id);
                      }
                      setSelectedSubmissions(newSet);
                    }}
                    className="mt-1 w-4 h-4 rounded border-white/20 bg-white/5"
                  />
                  <div className="flex flex-col gap-2">
                    <button
                      onClick={() => setReviewingSubmission(submission.id)}
                      className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs font-medium text-white hover:bg-white/10"
                    >
                      Details
                    </button>
                    {submission.sm_verification_status !== "verified" && (
                      <button
                        onClick={() => handleReview(submission.id, "verified")}
                        disabled={updating}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 text-xs font-medium hover:bg-emerald-500/30 disabled:opacity-50"
                      >
                        Verify
                      </button>
                    )}
                    {submission.sm_verification_status !== "rejected" && (
                      <button
                        onClick={() => handleReview(submission.id, "rejected")}
                        disabled={updating}
                        className="px-3 py-1.5 rounded-lg bg-red-500/20 text-red-400 text-xs font-medium hover:bg-red-500/30 disabled:opacity-50"
                      >
                        Reject
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <AnimatePresence>
        {reviewingSubmission && (
          <SMPanelComparisonModal
            creatorCampaignId={reviewingSubmission}
            onClose={() => setReviewingSubmission(null)}
            onUpdate={fetchSubmissions}
          />
        )}
      </AnimatePresence>

      {viewingScreenshot && (
        <div
          className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={() => setViewingScreenshot(null)}
        >
          <div className="max-w-4xl w-full">
            <img
              src={viewingScreenshot}
              alt="Screenshot proof"
              className="max-w-full max-h-[90vh] rounded-lg"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>
      )}
    </div>
  );
};
