import React, { useEffect, useState } from "react";
import {
  X,
  Check,
  XCircle,
  AlertCircle,
  Shield,
  Music,
  FileText,
  TrendingUp,
  CheckSquare,
  Image as ImageIcon,
} from "lucide-react";
import { supabase } from "../../utils/supabase/client";
import { toast } from "sonner";
import { motion } from "motion/react";

interface VerificationResult {
  id: string;
  verification_type: string;
  verification_method: string;
  status: string;
  confidence_score: number | null;
  details_json: any;
  evidence_url: string | null;
  screenshot_url?: string | null;
  verified_by: string | null;
  verified_at: string;
  created_at: string;
}

interface VerificationDetailsModalProps {
  entryId?: string;
  campaignId?: string;
  type: "contest" | "sm_panel";
  onClose: () => void;
  onUpdate: () => void;
}

export const VerificationDetailsModal: React.FC<
  VerificationDetailsModalProps
> = ({ entryId, campaignId, type, onClose, onUpdate }) => {
  const [verificationResults, setVerificationResults] = useState<
    VerificationResult[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<string>("summary");
  const [reviewNotes, setReviewNotes] = useState("");
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    const fetchVerificationResults = async () => {
      setLoading(true);
      try {
        if (type === "contest" && entryId) {
          const { data, error } = await supabase
            .from("contest_entry_verification_results")
            .select("*")
            .eq("contest_entry_id", entryId)
            .order("created_at", { ascending: false });

          if (error) throw error;
          setVerificationResults(data || []);
        } else if (type === "sm_panel" && campaignId) {
          const { data, error } = await supabase
            .from("sm_panel_verification_results")
            .select("*")
            .eq("creator_campaign_id", campaignId)
            .order("created_at", { ascending: false });

          if (error) throw error;
          setVerificationResults(data || []);
        }
      } catch (error) {
        console.error("Failed to fetch verification results:", error);
        toast.error("Failed to load verification details");
      } finally {
        setLoading(false);
      }
    };

    fetchVerificationResults();
  }, [entryId, campaignId, type]);

  const handleReview = async (status: "approved" | "rejected" | "verified") => {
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

      const endpoint =
        type === "contest"
          ? `${ADMIN_FUNCTION_BASE}/admin/contest-entries/${entryId}/review`
          : `${ADMIN_FUNCTION_BASE}/admin/sm-panel/${campaignId}/review`;

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${data.session.access_token}`,
          apikey: ADMIN_ANON_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          status:
            type === "contest"
              ? status
              : status === "approved"
              ? "verified"
              : "rejected",
          notes: reviewNotes.trim() || undefined,
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Failed to update");
      }

      toast.success(
        `Entry ${
          status === "approved" || status === "verified"
            ? "approved"
            : "rejected"
        }`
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

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "pass":
        return <Check className="w-4 h-4 text-emerald-400" />;
      case "fail":
        return <XCircle className="w-4 h-4 text-red-400" />;
      case "warning":
        return <AlertCircle className="w-4 h-4 text-amber-400" />;
      case "suspicious":
        return <AlertCircle className="w-4 h-4 text-red-400" />;
      default:
        return <AlertCircle className="w-4 h-4 text-slate-400" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pass":
        return "bg-emerald-500/10 text-emerald-400 border-emerald-500/20";
      case "fail":
        return "bg-red-500/10 text-red-400 border-red-500/20";
      case "warning":
        return "bg-amber-500/10 text-amber-400 border-amber-500/20";
      case "suspicious":
        return "bg-red-500/10 text-red-400 border-red-500/20";
      default:
        return "bg-slate-500/10 text-slate-400 border-slate-500/20";
    }
  };

  const formatJSON = (json: any) => {
    if (!json) return "No details available";
    try {
      return JSON.stringify(json, null, 2);
    } catch {
      return String(json);
    }
  };

  const contestTabs = [
    { id: "summary", label: "Summary", icon: FileText },
    { id: "sound", label: "Sound Verification", icon: Music },
    { id: "brief", label: "Brief Compliance", icon: FileText },
    { id: "engagement", label: "Engagement", icon: TrendingUp },
  ];

  const smPanelTabs = [
    { id: "summary", label: "Summary", icon: FileText },
    { id: "task", label: "Task Completion", icon: CheckSquare },
    { id: "screenshot", label: "Screenshot", icon: ImageIcon },
  ];

  const tabs = type === "contest" ? contestTabs : smPanelTabs;

  const getResultsByType = (type: string) => {
    return verificationResults.filter((r) => r.verification_type === type);
  };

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
        className="bg-[#0D0D0D] border border-white/10 rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col"
      >
        <div className="flex items-center justify-between p-6 border-b border-white/10">
          <h2 className="text-xl font-semibold">Verification Details</h2>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex border-b border-white/10">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-3 text-sm font-medium transition-colors ${
                  isActive
                    ? "text-white border-b-2 border-blue-500"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="text-center py-12 text-slate-400">Loading...</div>
          ) : activeTab === "summary" ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white/5 rounded-lg p-4">
                  <p className="text-xs text-slate-400 mb-1">
                    Total Verifications
                  </p>
                  <p className="text-2xl font-bold">
                    {verificationResults.length}
                  </p>
                </div>
                <div className="bg-white/5 rounded-lg p-4">
                  <p className="text-xs text-slate-400 mb-1">
                    Latest Verification
                  </p>
                  <p className="text-sm">
                    {verificationResults[0]
                      ? new Date(
                          verificationResults[0].verified_at
                        ).toLocaleDateString()
                      : "N/A"}
                  </p>
                </div>
              </div>
              <div className="space-y-2">
                <h3 className="font-semibold text-sm">Recent Results</h3>
                {verificationResults.slice(0, 5).map((result) => (
                  <div
                    key={result.id}
                    className="bg-white/5 rounded-lg p-3 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      {getStatusIcon(result.status)}
                      <div>
                        <p className="text-sm font-medium">
                          {result.verification_type.replace(/_/g, " ")}
                        </p>
                        <p className="text-xs text-slate-400">
                          {result.verification_method} •{" "}
                          {new Date(result.verified_at).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-1 rounded text-xs font-medium border ${getStatusColor(
                        result.status
                      )}`}
                    >
                      {result.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {getResultsByType(activeTab).length === 0 ? (
                <div className="text-center py-12 text-slate-400">
                  No {activeTab} verification results found
                </div>
              ) : (
                getResultsByType(activeTab).map((result) => (
                  <div
                    key={result.id}
                    className="bg-white/5 rounded-lg p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        {getStatusIcon(result.status)}
                        <div>
                          <p className="font-medium">
                            {result.verification_method.replace(/_/g, " ")}
                          </p>
                          <p className="text-xs text-slate-400">
                            {new Date(result.verified_at).toLocaleString()}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {result.confidence_score !== null && (
                          <div className="text-right">
                            <p className="text-xs text-slate-400">Confidence</p>
                            <p className="text-sm font-semibold">
                              {Math.round(result.confidence_score)}%
                            </p>
                          </div>
                        )}
                        <span
                          className={`px-2 py-1 rounded text-xs font-medium border ${getStatusColor(
                            result.status
                          )}`}
                        >
                          {result.status}
                        </span>
                      </div>
                    </div>
                    {result.details_json && (
                      <div>
                        <p className="text-xs text-slate-400 mb-2">Details:</p>
                        <pre className="bg-black/30 rounded-lg p-3 text-xs overflow-x-auto">
                          {formatJSON(result.details_json)}
                        </pre>
                      </div>
                    )}
                    {result.evidence_url && (
                      <div>
                        <a
                          href={result.evidence_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm text-[#0ea5e9] hover:underline"
                        >
                          View Evidence
                        </a>
                      </div>
                    )}
                    {result.screenshot_url && (
                      <div>
                        <img
                          src={result.screenshot_url}
                          alt="Screenshot"
                          className="max-w-full rounded-lg border border-white/10"
                        />
                      </div>
                    )}
                    {result.verified_by && (
                      <p className="text-xs text-slate-400">
                        Verified by: {result.verified_by}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        <div className="border-t border-white/10 p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">
              Review Notes
            </label>
            <textarea
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              placeholder="Add review notes..."
              className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 resize-none"
              rows={3}
            />
          </div>
          <div className="flex gap-3">
            <button
              onClick={() =>
                handleReview(type === "contest" ? "approved" : "verified")
              }
              disabled={updating}
              className="flex-1 px-4 py-2 rounded-lg bg-emerald-500/20 text-emerald-400 font-medium hover:bg-emerald-500/30 disabled:opacity-50"
            >
              {type === "contest" ? "Approve" : "Verify"}
            </button>
            <button
              onClick={() => handleReview("rejected")}
              disabled={updating}
              className="flex-1 px-4 py-2 rounded-lg bg-red-500/20 text-red-400 font-medium hover:bg-red-500/30 disabled:opacity-50"
            >
              Reject
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
