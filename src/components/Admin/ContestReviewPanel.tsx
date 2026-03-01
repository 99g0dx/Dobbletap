import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  Trophy,
  ExternalLink,
  Check,
  XCircle,
  AlertCircle,
  Filter,
  X,
  ChevronDown,
  Calendar,
  Search,
  Trash2,
} from "lucide-react";
import { supabase } from "../../utils/supabase/client";
import { toast } from "sonner";
import { motion, AnimatePresence } from "motion/react";
import { ContestComparisonModal } from "./ContestComparisonModal";
import { CampaignListView } from "./CampaignListView";
import { PageHeader } from "../PageHeader";

interface ContestEntry {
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
  verification_status: string | null;
  sound_verified: boolean | null;
  sound_verification_method: string | null;
  brief_compliance_status: string | null;
  engagement_verified: boolean | null;
  engagement_verification_method: string | null;
  admin_reviewed_at: string | null;
  admin_review_notes: string | null;
  last_verified_at: string | null;
  campaign_title?: string;
  campaign_brand?: string;
  creator_name?: string;
  creator_email?: string;
}

interface Filters {
  verification_status: string[];
  campaign_id: string;
  sound_verified: string | null;
  brief_compliance: string | null;
  engagement_verified: string | null;
  date_from: string;
  date_to: string;
}

const ADMIN_FUNCTION_BASE = `${
  import.meta.env.VITE_SUPABASE_URL
}/functions/v1/make-server-8061e72e`;
const ADMIN_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? "";

interface ContestReviewPanelProps {
  /** When provided, open directly to this campaign (e.g. from Admin Campaigns page). */
  initialCampaign?: { id: string; title: string; brand: string } | null;
  /** When provided, Back to Campaigns calls this instead of clearing selection (parent handles list). */
  onBack?: () => void;
}

export const ContestReviewPanel: React.FC<ContestReviewPanelProps> = ({
  initialCampaign = null,
  onBack,
}) => {
  const [selectedCampaign, setSelectedCampaign] = useState<{
    id: string;
    title: string;
    brand: string;
  } | null>(initialCampaign ?? null);

  useEffect(() => {
    if (initialCampaign) setSelectedCampaign(initialCampaign);
  }, [initialCampaign?.id]);
  const [entries, setEntries] = useState<ContestEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<Filters>({
    verification_status: [],
    campaign_id: "",
    sound_verified: null,
    brief_compliance: null,
    engagement_verified: null,
    date_from: "",
    date_to: "",
  });
  const [showFilters, setShowFilters] = useState(false);
  const [sortBy, setSortBy] = useState<{ field: string; dir: "asc" | "desc" }>({
    field: "created_at",
    dir: "desc",
  });
  const [selectedEntries, setSelectedEntries] = useState<Set<string>>(
    new Set(),
  );
  const [reviewingEntry, setReviewingEntry] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);
  const [campaignSourceId, setCampaignSourceId] = useState<string | null>(null);
  const [dttrackerLinkLoading, setDttrackerLinkLoading] = useState(false);
  const [dttrackerLinkSaving, setDttrackerLinkSaving] = useState(false);
  const [dttrackerInputValue, setDttrackerInputValue] = useState("");
  const [dttrackerConfigured, setDttrackerConfigured] = useState<
    boolean | null
  >(null);
  const [resyncLoading, setResyncLoading] = useState(false);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const getValidToken = async (): Promise<string | null> => {
    const { error } = await supabase.auth.getUser();
    if (error) await supabase.auth.refreshSession();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return session?.access_token ?? null;
  };

  // Fetch campaign DTTracker link status when a campaign is selected
  useEffect(() => {
    if (!selectedCampaign?.id) {
      setCampaignSourceId(null);
      setDttrackerInputValue("");
      return;
    }
    let cancelled = false;
    setDttrackerLinkLoading(true);
    (async () => {
      try {
        const token = await getValidToken();
        if (!token || cancelled) return;
        const res = await fetch(
          `${ADMIN_FUNCTION_BASE}/admin/campaigns/${selectedCampaign.id}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              apikey: ADMIN_ANON_KEY,
            },
          },
        );
        const json = await res.json().catch(() => ({}));
        if (!cancelled && res.ok && json?.source_campaign_id) {
          setCampaignSourceId(json.source_campaign_id);
          setDttrackerInputValue(json.source_campaign_id);
        } else if (!cancelled) {
          setCampaignSourceId(null);
          setDttrackerInputValue("");
        }
      } catch {
        if (!cancelled) setCampaignSourceId(null);
      } finally {
        if (!cancelled) setDttrackerLinkLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedCampaign?.id]);

  // Fetch DTTracker API config status on mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const token = await getValidToken();
        if (!token || cancelled) return;
        const res = await fetch(`${ADMIN_FUNCTION_BASE}/admin/api-status`, {
          headers: {
            Authorization: `Bearer ${token}`,
            apikey: ADMIN_ANON_KEY,
          },
        });
        const json = await res.json().catch(() => ({}));
        if (!cancelled && res.ok) {
          setDttrackerConfigured(!!json.dttracker);
        }
      } catch {
        // ignore
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const fetchEntries = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getValidToken();
      if (!token) {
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
      if (filters.sound_verified !== null) {
        params.append("sound_verified", filters.sound_verified);
      }
      if (filters.brief_compliance) {
        params.append("brief_compliance", filters.brief_compliance);
      }
      if (filters.engagement_verified !== null) {
        params.append("engagement_verified", filters.engagement_verified);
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
        `${ADMIN_FUNCTION_BASE}/admin/contest-entries?${params.toString()}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            apikey: ADMIN_ANON_KEY,
            "Content-Type": "application/json",
          },
        },
      );

      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        const serverError = result?.error || "Failed to fetch entries";
        const message =
          response.status === 401
            ? "Unauthorized. Ensure your account has Admin role (set profiles.role = 'admin' for your user in Supabase Table Editor)."
            : serverError;
        throw new Error(message);
      }

      const formattedEntries: ContestEntry[] = (result.entries || []).map(
        (row: any) => {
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
            campaign_id: row.campaign_id,
            creator_id: row.creator_id,
            post_url: row.post_url,
            note: row.note,
            status: row.status,
            engagement_likes: row.engagement_likes,
            engagement_views: row.engagement_views,
            rank: row.rank,
            created_at: row.created_at,
            verification_status: row.verification_status || "pending",
            sound_verified: row.sound_verified,
            sound_verification_method: row.sound_verification_method,
            brief_compliance_status: row.brief_compliance_status || "pending",
            engagement_verified: row.engagement_verified,
            engagement_verification_method: row.engagement_verification_method,
            admin_reviewed_at: row.admin_reviewed_at,
            admin_review_notes: row.admin_review_notes,
            last_verified_at: row.last_verified_at,
            campaign_title: campaign?.title,
            campaign_brand: campaign?.brand,
            creator_name: creator?.display_name || "Creator",
            creator_email: profile?.email,
          };
        },
      );

      setEntries(formattedEntries);
    } catch (error) {
      console.error("Failed to fetch contest entries:", error);
      const message =
        error instanceof Error
          ? error.message
          : "Failed to load contest entries";
      toast.error(message);
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, [filters, sortBy, selectedCampaign]);

  useEffect(() => {
    if (!selectedCampaign) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      fetchEntries();
    }, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [selectedCampaign, fetchEntries]);

  const handleReview = async (
    entryId: string,
    status: "approved" | "rejected",
    notes?: string,
  ) => {
    setUpdating(true);
    try {
      const token = await getValidToken();
      if (!token) {
        toast.error("Not authenticated");
        return;
      }
      const response = await fetch(
        `${ADMIN_FUNCTION_BASE}/admin/contest-entries/${entryId}/review`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            apikey: ADMIN_ANON_KEY,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status, notes, sync: false }),
        },
      );

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Failed to update");
      }

      toast.success(`Entry ${status === "approved" ? "approved" : "rejected"}`);
      if (result.warnings?.length) {
        result.warnings.forEach((w: string) => toast.warning(w));
      }
      fetchEntries();
      setReviewingEntry(null);
    } catch (error) {
      console.error("Review error:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to update entry",
      );
    } finally {
      setUpdating(false);
    }
  };

  const handleDeleteEntry = async (entryId: string) => {
    if (!window.confirm("Delete this contest entry? This cannot be undone."))
      return;
    setUpdating(true);
    try {
      const { error } = await supabase
        .from("contest_entries")
        .delete()
        .eq("id", entryId);
      if (error) throw error;
      toast.success("Entry deleted");
      fetchEntries();
      setSelectedEntries((prev) => {
        const next = new Set(prev);
        next.delete(entryId);
        return next;
      });
    } catch (err) {
      console.error("Delete entry error:", err);
      toast.error(
        err instanceof Error ? err.message : "Failed to delete entry",
      );
    } finally {
      setUpdating(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedEntries.size === 0) {
      toast.error("No entries selected");
      return;
    }
    if (
      !window.confirm(
        `Delete ${selectedEntries.size} selected entr${selectedEntries.size === 1 ? "y" : "ies"}? This cannot be undone.`,
      )
    )
      return;
    setUpdating(true);
    try {
      for (const entryId of selectedEntries) {
        const { error } = await supabase
          .from("contest_entries")
          .delete()
          .eq("id", entryId);
        if (error) throw error;
      }
      toast.success(
        `${selectedEntries.size} entr${selectedEntries.size === 1 ? "y" : "ies"} deleted`,
      );
      setSelectedEntries(new Set());
      fetchEntries();
    } catch (err) {
      console.error("Bulk delete error:", err);
      toast.error(
        err instanceof Error ? err.message : "Failed to delete entries",
      );
    } finally {
      setUpdating(false);
    }
  };

  const handleDeleteContest = async () => {
    if (!selectedCampaign) return;
    if (
      !window.confirm(
        "Delete this contest and all its entries? This cannot be undone.",
      )
    )
      return;
    setUpdating(true);
    try {
      const { error } = await supabase
        .from("campaigns")
        .delete()
        .eq("campaign_id", selectedCampaign.id);
      if (error) throw error;
      toast.success("Contest deleted");
      setSelectedCampaign(null);
      setEntries([]);
      setSelectedEntries(new Set());
      setCampaignSourceId(null);
    } catch (err) {
      console.error("Delete contest error:", err);
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to delete contest. It may have related offers or data.",
      );
    } finally {
      setUpdating(false);
    }
  };

  const handleBulkAction = async (action: "approved" | "rejected") => {
    if (selectedEntries.size === 0) {
      toast.error("No entries selected");
      return;
    }

    setUpdating(true);
    try {
      const promises = Array.from(selectedEntries).map((entryId) =>
        handleReview(entryId, action),
      );
      await Promise.all(promises);
      setSelectedEntries(new Set());
      toast.success(
        `Bulk ${action === "approved" ? "approval" : "rejection"} completed`,
      );
    } catch (error) {
      console.error("Bulk action error:", error);
      toast.error("Some entries failed to update");
    } finally {
      setUpdating(false);
    }
  };

  const handleLinkDttracker = async () => {
    const id = dttrackerInputValue.trim();
    if (!id || !selectedCampaign?.id) {
      toast.error("Enter DTTracker activation/campaign ID");
      return;
    }
    setDttrackerLinkSaving(true);
    try {
      const token = await getValidToken();
      if (!token) {
        toast.error("Not authenticated");
        return;
      }
      const res = await fetch(
        `${ADMIN_FUNCTION_BASE}/admin/campaigns/${selectedCampaign.id}/link-dttracker`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            apikey: ADMIN_ANON_KEY,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ source_campaign_id: id }),
        },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || "Failed to link");
      }
      setCampaignSourceId(id);
      toast.success(
        "Campaign linked to DTTracker. Approved entries will sync.",
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to link");
    } finally {
      setDttrackerLinkSaving(false);
    }
  };

  const handleResyncToDttracker = async () => {
    if (!selectedCampaign?.id || !campaignSourceId) return;
    setResyncLoading(true);
    try {
      const token = await getValidToken();
      if (!token) {
        toast.error("Not authenticated");
        return;
      }
      const res = await fetch(
        `${ADMIN_FUNCTION_BASE}/admin/resync-contest-entries`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            apikey: ADMIN_ANON_KEY,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ campaign_id: selectedCampaign.id }),
        },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || "Resync failed");
      }
      const ok = (json as { ok?: boolean }).ok;
      const results =
        (
          json as {
            results?: { entryId: string; success: boolean; error?: string }[];
          }
        ).results ?? [];
      const succeeded = results.filter((r) => r.success).length;
      const failed = results.filter((r) => !r.success).length;
      if (ok && failed === 0) {
        toast.success(
          `Resynced ${succeeded} entries to DTTracker (post URLs sent).`,
        );
      } else if (succeeded > 0) {
        toast.warning(
          `Resynced ${succeeded} entries; ${failed} failed. Check DTTracker link.`,
        );
      } else {
        const failedResults = results.filter((r) => !r.success);
        if (failedResults.length) {
          console.warn("[DTTracker resync] Failed entries:", failedResults);
        }
        toast.warning(
          failed > 0
            ? `Resync had failures (${failed} entries). Check activation ID and DTTracker. See console for details.`
            : "Resync failed. Check activation ID and DTTracker.",
        );
      }
    } catch (err) {
      console.warn("[DTTracker resync] Error:", err);
      toast.warning(
        err instanceof Error ? err.message : "Resync failed. Check DTTracker.",
      );
    } finally {
      setResyncLoading(false);
    }
  };

  const getStatusBadge = (status: string | null) => {
    const s = status || "pending";
    const styles: Record<string, string> = {
      pending: "bg-amber-500/10 text-amber-400 border-amber-500/20",
      auto_verified: "bg-blue-500/10 text-blue-400 border-blue-500/20",
      needs_review: "bg-orange-500/10 text-orange-400 border-orange-500/20",
      approved: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
      rejected: "bg-red-500/10 text-red-400 border-red-500/20",
    };
    return styles[s] || styles.pending;
  };

  const activeFilterCount = [
    filters.verification_status.length,
    filters.campaign_id,
    filters.sound_verified,
    filters.brief_compliance,
    filters.engagement_verified,
    filters.date_from,
    filters.date_to,
  ].filter(Boolean).length;

  if (!selectedCampaign) {
    if (onBack) return null;
    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white hidden lg:block">
            Contest Review
          </h1>
          <p className="text-slate-400 text-sm mt-0 lg:mt-1">
            Select a contest to review and approve entries. Use Sync to DTTracker to send post URLs.
          </p>
        </div>
        <CampaignListView
          campaignType="contest"
          onSelectCampaign={(c) => setSelectedCampaign(c)}
        />
      </div>
    );
  }

  const handleBackToCampaigns = () => {
    if (onBack) onBack();
    setSelectedCampaign(null);
    setEntries([]);
    setSelectedEntries(new Set());
    setCampaignSourceId(null);
  };

  return (
    <div className="space-y-8">
      <PageHeader
        showBack
        onBack={handleBackToCampaigns}
        title={selectedCampaign.title}
        subtitle={selectedCampaign.brand}
        titleClassName="hidden lg:block"
        subtitleClassName="mt-0 lg:mt-1"
        action={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowFilters(!showFilters)}
              aria-pressed={showFilters}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-sm font-medium text-white hover:bg-white/10 transition-colors"
            >
              <Filter className="w-4 h-4" />
              Filters
              {activeFilterCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-blue-500/20 text-blue-400 text-xs font-semibold">
                  {activeFilterCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={handleDeleteContest}
              disabled={updating}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm font-medium hover:bg-red-500/20 disabled:opacity-50 transition-colors"
              title="Delete this contest and all its entries"
              aria-label="Delete contest"
            >
              <Trash2 className="w-4 h-4" />
              Delete contest
            </button>
          </div>
        }
      />

      {/* DTTracker: Approve = status only. Sync = send post URLs to DTTracker. */}
      <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 shadow-sm">
        <h3 className="text-sm font-semibold text-white/80 uppercase tracking-wider mb-3">
          DTTracker sync
        </h3>
        {dttrackerLinkLoading ? (
          <p className="text-sm text-slate-400">Loading link status…</p>
        ) : campaignSourceId ? (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm text-slate-300">
                <span className="font-medium text-emerald-400">Linked</span> —
                activation ID <code className="px-1.5 py-0.5 rounded bg-white/10 text-slate-300 font-mono text-xs">{campaignSourceId}</code>.
                Approve sets status only; use <strong className="text-white/90">Sync to DTTracker</strong> below to send post URLs.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResyncToDttracker}
              disabled={resyncLoading}
              className="flex-shrink-0 min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 text-sm font-medium hover:bg-emerald-500/30 disabled:opacity-50 disabled:pointer-events-none transition-colors"
            >
              {resyncLoading ? "Syncing…" : "Sync to DTTracker"}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {dttrackerConfigured === false && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20">
                <p className="text-sm text-red-400">
                  DTTracker API is not configured. Set DTTRACKER_API_URL and DTTRACKER_API_KEY on the server.
                </p>
              </div>
            )}
            <p className="text-sm text-amber-400/90">
              Not linked. Link this contest so you can sync approved entries to DTTracker.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="text"
                value={dttrackerInputValue}
                onChange={(e) => setDttrackerInputValue(e.target.value)}
                placeholder="DTTracker activation / campaign ID"
                className="min-w-[200px] flex-1 max-w-xs min-h-[44px] px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500/50"
              />
              <button
                type="button"
                onClick={handleLinkDttracker}
                disabled={dttrackerLinkSaving || !dttrackerInputValue.trim()}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-sky-500/20 border border-sky-500/30 text-sky-400 text-sm font-medium hover:bg-sky-500/30 disabled:opacity-50 disabled:pointer-events-none transition-colors"
              >
                {dttrackerLinkSaving ? "Linking…" : "Link to DTTracker"}
              </button>
            </div>
          </div>
        )}
      </section>

      {selectedEntries.size > 1 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-white/5 p-3">
          <span className="text-sm text-slate-400 mr-1">
            {selectedEntries.size} selected
          </span>
          <button
            onClick={() => handleBulkAction("approved")}
            disabled={updating}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-500/20 text-emerald-400 text-sm font-medium hover:bg-emerald-500/30 disabled:opacity-50 transition-colors"
          >
            Bulk Approve
          </button>
          <button
            onClick={() => handleBulkAction("rejected")}
            disabled={updating}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-red-500/20 text-red-400 text-sm font-medium hover:bg-red-500/30 disabled:opacity-50 transition-colors"
          >
            Bulk Reject
          </button>
          <button
            onClick={handleBulkDelete}
            disabled={updating}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-red-500/10 text-red-400 text-sm font-medium hover:bg-red-500/20 disabled:opacity-50 inline-flex items-center gap-2 transition-colors"
            title="Delete selected entries"
          >
            <Trash2 className="w-4 h-4" />
            Bulk Delete
          </button>
          <button
            onClick={() => setSelectedEntries(new Set())}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-white/5 text-slate-400 text-sm font-medium hover:bg-white/10 transition-colors"
          >
            Clear
          </button>
        </div>
      )}

      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 space-y-4"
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
                      (opt) => opt.value,
                    );
                    setFilters({ ...filters, verification_status: values });
                  }}
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white"
                  size={3}
                >
                  <option value="pending">Pending</option>
                  <option value="auto_verified">Auto Verified</option>
                  <option value="needs_review">Needs Review</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Sound Verified
                </label>
                <select
                  value={filters.sound_verified || ""}
                  onChange={(e) =>
                    setFilters({
                      ...filters,
                      sound_verified: e.target.value || null,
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
                  Brief Compliance
                </label>
                <select
                  value={filters.brief_compliance || ""}
                  onChange={(e) =>
                    setFilters({
                      ...filters,
                      brief_compliance: e.target.value || null,
                    })
                  }
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white"
                >
                  <option value="">All</option>
                  <option value="compliant">Compliant</option>
                  <option value="non_compliant">Non-Compliant</option>
                  <option value="needs_review">Needs Review</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Engagement Verified
                </label>
                <select
                  value={filters.engagement_verified || ""}
                  onChange={(e) =>
                    setFilters({
                      ...filters,
                      engagement_verified: e.target.value || null,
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
                      sound_verified: null,
                      brief_compliance: null,
                      engagement_verified: null,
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

      <div className="flex flex-wrap items-center justify-between gap-4">
        <span className="text-sm text-slate-400">
          {entries.length} {entries.length === 1 ? "entry" : "entries"}
        </span>
        <div className="flex items-center gap-2">
          <label htmlFor="contest-sort" className="text-sm text-slate-400">
            Sort by
          </label>
          <select
            id="contest-sort"
            value={`${sortBy.field}-${sortBy.dir}`}
            onChange={(e) => {
              const [field, dir] = e.target.value.split("-");
              setSortBy({ field, dir: dir as "asc" | "desc" });
            }}
            className="min-h-[44px] bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-sm text-white focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500/50"
          >
            <option value="created_at-desc">Newest First</option>
            <option value="created_at-asc">Oldest First</option>
            <option value="verification_status-asc">Status A-Z</option>
            <option value="engagement_likes-desc">Most Likes</option>
            <option value="engagement_views-desc">Most Views</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 rounded-2xl bg-white/[0.06] animate-pulse"
            />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-white/[0.04] py-16 text-center text-slate-400">
          <Trophy className="w-12 h-12 mx-auto mb-4 opacity-50" />
          <p className="text-sm">No contest entries found</p>
        </div>
      ) : (
        <div className="space-y-4">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 hover:bg-white/[0.06] transition-colors"
            >
              <div className="flex items-start gap-3 mb-4 pb-3 border-b border-white/5">
                <label className="flex items-center gap-2 cursor-pointer flex-shrink-0">
                  <input
                    type="checkbox"
                    checked={selectedEntries.has(entry.id)}
                    onChange={(e) => {
                      const newSet = new Set(selectedEntries);
                      if (e.target.checked) {
                        newSet.add(entry.id);
                      } else {
                        newSet.delete(entry.id);
                      }
                      setSelectedEntries(newSet);
                    }}
                    className="w-4 h-4 rounded border-white/20 bg-white/5 text-emerald-500 focus:ring-emerald-500/50"
                  />
                  <span className="text-xs text-slate-400">Select</span>
                </label>
              </div>
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex items-center gap-3 flex-wrap">
                    <div>
                      <span className="font-medium text-white">
                        {entry.creator_name}
                      </span>
                      <span className="text-slate-400 text-sm ml-2">
                        {entry.creator_email}
                      </span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-medium border ${getStatusBadge(
                        entry.verification_status,
                      )}`}
                    >
                      {entry.verification_status?.replace(/_/g, " ") ||
                        "pending"}
                    </span>
                    {entry.sound_verified !== null && (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs ${
                          entry.sound_verified
                            ? "bg-emerald-500/10 text-emerald-400"
                            : "bg-red-500/10 text-red-400"
                        }`}
                      >
                        {entry.sound_verified ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <XCircle className="w-3 h-3" />
                        )}
                        Sound
                      </span>
                    )}
                    {entry.brief_compliance_status && (
                      <span
                        className={`px-2 py-0.5 rounded text-xs ${
                          entry.brief_compliance_status === "compliant"
                            ? "bg-emerald-500/10 text-emerald-400"
                            : entry.brief_compliance_status === "non_compliant"
                              ? "bg-red-500/10 text-red-400"
                              : "bg-amber-500/10 text-amber-400"
                        }`}
                      >
                        Brief:{" "}
                        {entry.brief_compliance_status.replace(/_/g, " ")}
                      </span>
                    )}
                    {entry.engagement_verified !== null && (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs ${
                          entry.engagement_verified
                            ? "bg-emerald-500/10 text-emerald-400"
                            : "bg-red-500/10 text-red-400"
                        }`}
                      >
                        {entry.engagement_verified ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <XCircle className="w-3 h-3" />
                        )}
                        Engagement
                      </span>
                    )}
                  </div>
                  <div>
                    <span className="text-sm font-medium text-white">
                      {entry.campaign_brand} - {entry.campaign_title}
                    </span>
                  </div>
                  {entry.post_url && (
                    <a
                      href={entry.post_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm text-[#0ea5e9] hover:underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      {entry.post_url}
                    </a>
                  )}
                  <div className="flex items-center gap-4 text-xs text-slate-400">
                    {entry.engagement_likes && (
                      <span>
                        Likes: {entry.engagement_likes.toLocaleString()}
                      </span>
                    )}
                    {entry.engagement_views && (
                      <span>
                        Views: {entry.engagement_views.toLocaleString()}
                      </span>
                    )}
                    <span>
                      Created: {new Date(entry.created_at).toLocaleDateString()}
                    </span>
                    {entry.last_verified_at && (
                      <span>
                        Verified:{" "}
                        {new Date(entry.last_verified_at).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                  {entry.admin_review_notes && (
                    <div className="mt-2 p-2 bg-white/5 rounded-lg">
                      <p className="text-xs text-slate-400 mb-1">
                        Admin Notes:
                      </p>
                      <p className="text-sm text-slate-300">
                        {entry.admin_review_notes}
                      </p>
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 lg:flex-col lg:items-end lg:flex-shrink-0">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setReviewingEntry(entry.id)}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-sm font-medium text-white hover:bg-white/10 transition-colors"
                    >
                      Details
                    </button>
                    {entry.verification_status !== "approved" && (
                      <button
                        type="button"
                        onClick={() => handleReview(entry.id, "approved")}
                        disabled={updating}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-500/20 text-emerald-400 text-sm font-medium hover:bg-emerald-500/30 disabled:opacity-50 transition-colors"
                      >
                        Approve
                      </button>
                    )}
                    {entry.verification_status !== "rejected" && (
                      <button
                        type="button"
                        onClick={() => handleReview(entry.id, "rejected")}
                        disabled={updating}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-red-500/20 text-red-400 text-sm font-medium hover:bg-red-500/30 disabled:opacity-50 transition-colors"
                      >
                        Reject
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteEntry(entry.id)}
                      disabled={updating}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-white/5 text-slate-400 text-sm font-medium hover:bg-red-500/20 hover:text-red-400 disabled:opacity-50 inline-flex items-center gap-2 transition-colors"
                      title="Delete this entry"
                      aria-label="Delete entry"
                    >
                      <Trash2 className="w-4 h-4" />
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <AnimatePresence>
        {reviewingEntry && (
          <ContestComparisonModal
            entryId={reviewingEntry}
            onClose={() => setReviewingEntry(null)}
            onUpdate={fetchEntries}
          />
        )}
      </AnimatePresence>
    </div>
  );
};
