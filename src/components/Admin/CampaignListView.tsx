import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
  Search,
  ChevronRight,
  ArrowUpDown,
  ChevronLeft,
  Trash2,
} from "lucide-react";
import { supabase } from "../../utils/supabase/client";
import { toast } from "sonner";

const ACTIVATIONS_PER_PAGE = 10;

interface CampaignWithCounts {
  campaign_id: string;
  title: string;
  brand: string;
  platform: string | null;
  created_at: string;
  total: number;
  pending: number;
}

interface CampaignListViewProps {
  campaignType: "contest" | "sm_panel" | "request";
  onSelectCampaign: (campaign: {
    id: string;
    title: string;
    brand: string;
  }) => void;
}

export const CampaignListView: React.FC<CampaignListViewProps> = ({
  campaignType,
  onSelectCampaign,
}) => {
  const [campaigns, setCampaigns] = useState<CampaignWithCounts[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"newest" | "most_pending">("newest");
  const [page, setPage] = useState(0);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const { data: campaignRows } = await supabase
        .from("campaigns")
        .select("campaign_id, title, brand, platform, created_at")
        .eq("campaign_type", campaignType)
        .order("created_at", { ascending: false });

      if (!campaignRows || campaignRows.length === 0) {
        setCampaigns([]);
        setLoading(false);
        return;
      }

      setCampaigns(campaignRows.map((c) => ({ ...c, total: 0, pending: 0 })));
      setLoading(false);

      // Load counts in background
      const campaignIds = campaignRows.map((c) => c.campaign_id);
      const counts: Record<string, { total: number; pending: number }> = {};
      const table =
        campaignType === "contest" ? "contest_entries" : "creator_campaigns";
      const statusCol =
        campaignType === "contest"
          ? "verification_status"
          : "sm_verification_status";

      const { data: entries } = await supabase
        .from(table)
        .select(`campaign_id, ${statusCol}`)
        .in("campaign_id", campaignIds);

      if (entries) {
        for (const e of entries) {
          const cid = (e as any).campaign_id;
          const status = (e as any)[statusCol];
          if (!counts[cid]) counts[cid] = { total: 0, pending: 0 };
          counts[cid].total++;
          if (!status || status === "pending" || status === "needs_review") {
            counts[cid].pending++;
          }
        }
      }

      setCampaigns(
        campaignRows.map((c) => ({
          ...c,
          total: counts[c.campaign_id]?.total ?? 0,
          pending: counts[c.campaign_id]?.pending ?? 0,
        })),
      );
    } catch (err) {
      console.error("Failed to fetch campaigns:", err);
      setLoading(false);
    }
  }, [campaignType]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filtered = useMemo(() => {
    let list = campaigns;
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.brand.toLowerCase().includes(q),
      );
    }
    if (sortBy === "most_pending") {
      list = [...list].sort((a, b) => b.pending - a.pending);
    }
    return list;
  }, [campaigns, search, sortBy]);

  const totalPages = Math.max(
    1,
    Math.ceil(filtered.length / ACTIVATIONS_PER_PAGE),
  );
  const currentPage = Math.min(page, totalPages - 1);
  const paginated = filtered.slice(
    currentPage * ACTIVATIONS_PER_PAGE,
    (currentPage + 1) * ACTIVATIONS_PER_PAGE,
  );

  useEffect(() => {
    setPage(0);
  }, [search, sortBy]);

  const handleDeleteCampaign = useCallback(
    async (e: React.MouseEvent, campaignId: string) => {
      e.stopPropagation();
      if (
        !window.confirm(
          "Delete this contest and all its entries? This cannot be undone.",
        )
      )
        return;
      try {
        const { error } = await supabase
          .from("campaigns")
          .delete()
          .eq("campaign_id", campaignId);
        if (error) throw error;
        toast.success("Contest deleted");
        fetchData();
      } catch (err) {
        console.error("Delete contest error:", err);
        toast.error(
          err instanceof Error
            ? err.message
            : "Failed to delete contest. It may have related offers or data.",
        );
      }
    },
    [fetchData],
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-6 h-6 border-2 border-white/20 border-t-white rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
        <div className="flex items-center gap-2 w-full sm:flex-1 sm:max-w-sm bg-white/[0.03] border border-white/[0.06] rounded-lg px-3 py-2 focus-within:border-[#0ea5e9]">
          <Search className="w-4 h-4 text-slate-500 flex-shrink-0" />
          <input
            type="text"
            placeholder="Search campaigns..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 min-w-0 bg-transparent text-sm text-white placeholder-slate-500 focus:outline-none"
          />
        </div>
        <button
          onClick={() =>
            setSortBy((s) => (s === "newest" ? "most_pending" : "newest"))
          }
          className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-3 py-2 min-h-[44px] text-xs text-slate-400 bg-white/[0.03] border border-white/[0.06] rounded-lg hover:bg-white/[0.06] transition-colors"
        >
          <ArrowUpDown className="w-3.5 h-3.5" />
          {sortBy === "newest" ? "Newest" : "Most Pending"}
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-16 text-slate-500 text-sm">
          {search ? "No campaigns match your search" : "No campaigns found"}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            {paginated.map((c) => (
              <button
                key={c.campaign_id}
                onClick={() =>
                  onSelectCampaign({
                    id: c.campaign_id,
                    title: c.title,
                    brand: c.brand,
                  })
                }
                className={`text-left bg-white/[0.03] border rounded-xl p-4 hover:bg-white/[0.06] transition-colors group ${
                  c.pending > 0
                    ? "border-l-4 border-l-amber-500/60 border-t-white/[0.06] border-r-white/[0.06] border-b-white/[0.06]"
                    : "border-white/[0.06]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-slate-500 mb-0.5">{c.brand}</p>
                    <p className="text-sm font-semibold text-white truncate">
                      {c.title}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    {campaignType === "contest" && (
                      <button
                        type="button"
                        onClick={(e) => handleDeleteCampaign(e, c.campaign_id)}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-red-500/20 hover:text-red-400 transition-colors"
                        title="Delete this contest"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                    <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-slate-400 transition-colors mt-1" />
                  </div>
                </div>

                {c.platform && (
                  <span className="inline-block mt-2 px-2 py-0.5 text-[10px] font-medium rounded bg-white/5 text-slate-400 capitalize">
                    {c.platform}
                  </span>
                )}

                <div className="flex items-center gap-3 mt-3 text-xs">
                  <span className="text-slate-500">
                    {c.total} submission{c.total !== 1 ? "s" : ""}
                  </span>
                  {c.pending > 0 && (
                    <span className="text-amber-400 font-medium">
                      {c.pending} pending
                    </span>
                  )}
                </div>

                <p className="text-[10px] text-slate-600 mt-2">
                  {new Date(c.created_at).toLocaleDateString()}
                </p>
              </button>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/10">
              <p className="text-sm text-slate-400">
                Page {currentPage + 1} of {totalPages}
                <span className="ml-2 text-slate-500">
                  ({filtered.length} campaign{filtered.length !== 1 ? "s" : ""})
                </span>
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={currentPage === 0}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm font-medium text-slate-300 hover:bg-white/10 disabled:opacity-40 disabled:pointer-events-none transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPage((p) => Math.min(totalPages - 1, p + 1))
                  }
                  disabled={currentPage >= totalPages - 1}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm font-medium text-slate-300 hover:bg-white/10 disabled:opacity-40 disabled:pointer-events-none transition-colors"
                >
                  Next
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
