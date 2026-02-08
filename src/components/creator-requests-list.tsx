import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../utils/supabase/client";
import { CreatorRequestModal } from "./creator-request-modal";

type RequestItem = {
  id: string;
  status: string;
  quoted_amount: number | null;
  response_message: string | null;
  responded_at: string | null;
};

type CreatorRequest = {
  id: string;
  dttracker_request_id: string;
  campaign_type: string;
  campaign_brief: string;
  deliverables: string[] | null;
  posts_per_creator: number;
  usage_rights: string;
  deadline: string;
  urgency: string;
  contact_person_name: string;
  contact_person_email: string;
  contact_person_phone: string | null;
  total_creators: number;
  created_at: string;
  creator_request_items: RequestItem[];
};

interface CreatorRequestsListProps {
  userId?: string;
  onRequestsUpdated?: () => void;
  onPendingCountChange?: (count: number) => void;
}

export function CreatorRequestsList({
  userId,
  onRequestsUpdated,
  onPendingCountChange,
}: CreatorRequestsListProps) {
  const [requests, setRequests] = useState<CreatorRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRequest, setSelectedRequest] = useState<CreatorRequest | null>(
    null
  );
  const [filter, setFilter] = useState<
    "all" | "pending" | "accepted" | "declined"
  >("all");
  const [missingDetailsCount, setMissingDetailsCount] = useState(0);
  const fetchingRef = useRef(false);
  const lastEmittedPendingCountRef = useRef<number | null>(null);

  const fetchRequests = async () => {
    if (!userId) {
      setRequests([]);
      setLoading(false);
      onPendingCountChange?.(0);
      return;
    }
    if (fetchingRef.current) return;

    try {
      fetchingRef.current = true;
      setLoading(true);

      const { data, error } = await supabase
        .from("creator_request_items")
        .select(
          `
          id,
          status,
          quoted_amount,
          response_message,
          responded_at,
          request_id,
          request:creator_requests(
            id,
            dttracker_request_id,
            campaign_type,
            campaign_brief,
            deliverables,
            posts_per_creator,
            usage_rights,
            deadline,
            urgency,
            contact_person_name,
            contact_person_email,
            contact_person_phone,
            total_creators,
            created_at
          )
        `
        )
        .eq("creator_id", userId)
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching creator requests:", error);
        setRequests([]);
        onPendingCountChange?.(0);
        setMissingDetailsCount(0);
        setLoading(false);
        fetchingRef.current = false;
        return;
      }

      const rows = (data ?? []) as any[];
      const missingRequestIds = rows
        .filter((row) => !row.request && row.request_id)
        .map((row) => row.request_id);

      let requestById = new Map<string, any>();
      if (missingRequestIds.length > 0) {
        const { data: missingRequests } = await supabase
          .from("creator_requests")
          .select(
            `
            id,
            dttracker_request_id,
            campaign_type,
            campaign_brief,
            deliverables,
            posts_per_creator,
            usage_rights,
            deadline,
            urgency,
            contact_person_name,
            contact_person_email,
            contact_person_phone,
            total_creators,
            created_at
          `
          )
          .in("id", missingRequestIds);
        (missingRequests ?? []).forEach((req: any) => {
          requestById.set(req.id, req);
        });
      }

      setMissingDetailsCount(
        rows.filter(
          (row) => !(row.request || requestById.get(row.request_id))
        ).length
      );

      const mapped = rows.map((row) => {
        const rawReq = row.request || requestById.get(row.request_id);
        const req = Array.isArray(rawReq) ? rawReq[0] : rawReq;
        const base = req ?? {
          id: row.request_id ?? row.id,
          dttracker_request_id: row.request_id ?? row.id,
          campaign_type: "request",
          campaign_brief: "Request details unavailable.",
          deliverables: [],
          posts_per_creator: 0,
          usage_rights: "—",
          deadline: new Date().toISOString(),
          urgency: "low",
          contact_person_name: "—",
          contact_person_email: "—",
          contact_person_phone: null,
          total_creators: 0,
          created_at: new Date().toISOString(),
        };
        return {
          ...base,
          urgency: (base.urgency ?? "low") as string,
          campaign_type: (base.campaign_type ?? "request") as string,
          creator_request_items: [
            {
              id: row.id,
              status: row.status,
              quoted_amount: row.quoted_amount,
              response_message: row.response_message,
              responded_at: row.responded_at,
            },
          ],
        } as CreatorRequest;
      });
      setRequests(mapped);
    } catch (error) {
      console.error("Error fetching creator requests:", error);
      setRequests([]);
      setMissingDetailsCount(0);
    } finally {
      setLoading(false);
      fetchingRef.current = false;
    }
  };

  useEffect(() => {
    fetchRequests();
  }, [userId]);

  const pendingCount = useMemo(
    () =>
      requests.filter((r) => r.creator_request_items[0]?.status === "pending")
        .length,
    [requests]
  );

  useEffect(() => {
    if (loading) return;
    if (lastEmittedPendingCountRef.current === pendingCount) return;
    lastEmittedPendingCountRef.current = pendingCount;
    onPendingCountChange?.(pendingCount);
  }, [pendingCount, onPendingCountChange, loading]);

  const filteredRequests = requests.filter((request) => {
    if (filter === "all") return true;
    return request.creator_request_items[0]?.status === filter;
  });

  const getUrgencyColor = (urgency: string) => {
    const safeUrgency = (urgency ?? "low").toLowerCase();
    switch (safeUrgency) {
      case "high":
        return "bg-red-500/15 text-red-300 border-red-500/30";
      case "medium":
        return "bg-amber-500/15 text-amber-300 border-amber-500/30";
      case "low":
        return "bg-emerald-500/15 text-emerald-300 border-emerald-500/30";
      default:
        return "bg-white/10 text-slate-200 border-white/10";
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-500" />
      </div>
    );
  }

  return (
    <div className="space-y-4 text-white">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Campaign Requests</h2>
          <p className="text-sm text-slate-400 mt-1">
            Brands interested in working with you
          </p>
        </div>
      {pendingCount > 0 && (
          <div className="bg-purple-600 text-white px-3 py-1 rounded-full text-sm font-medium">
            {pendingCount} Pending
          </div>
        )}
      </div>

      {missingDetailsCount > 0 && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          We found {missingDetailsCount} request
          {missingDetailsCount === 1 ? "" : "s"} but couldn’t load full details.
          This usually means an RLS policy issue on `creator_requests`.
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        {(
          [
            { key: "all", label: `All (${requests.length})` },
            { key: "pending", label: `Pending (${pendingCount})` },
            { key: "accepted", label: "Accepted" },
            { key: "declined", label: "Declined" },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            onClick={() => setFilter(item.key)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              filter === item.key
                ? "bg-purple-600 text-white"
                : "bg-white/10 text-slate-200 hover:bg-white/15"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Request Cards */}
      {filteredRequests.length === 0 ? (
        <div className="text-center py-12 bg-white/5 rounded-lg border border-white/10">
          <h3 className="mt-2 text-sm font-medium text-white">
            No requests found
          </h3>
          <p className="mt-1 text-sm text-slate-400">
            {filter === "all"
              ? "You don't have any campaign requests yet."
              : `No ${filter} requests.`}
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredRequests.map((request) => {
            const item = request.creator_request_items[0];
            const deliverables = Array.isArray(request.deliverables)
              ? request.deliverables
              : [];
            return (
              <div
                key={request.id}
                className="bg-[#0D0D0D] border border-white/10 rounded-lg p-5 hover:border-white/20 transition-colors"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <h3 className="text-lg font-semibold capitalize">
                        {request.campaign_type}
                      </h3>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${getUrgencyColor(
                          request.urgency
                        )}`}
                      >
                        {request.urgency} priority
                      </span>
                    </div>
                    <p className="text-sm text-slate-300 line-clamp-2">
                      {request.campaign_brief}
                    </p>
                  </div>
                  <button
                    onClick={() => setSelectedRequest(request)}
                    className="px-4 py-2 bg-white/10 text-sm rounded-lg hover:bg-white/20 transition-colors"
                  >
                    View
                  </button>
                </div>

                <div className="mt-4 flex flex-wrap gap-4 text-sm text-slate-300">
                  <span>
                    <span className="text-slate-400">Posts:</span>{" "}
                    {request.posts_per_creator}
                  </span>
                  <span>
                    <span className="text-slate-400">Deliverables:</span>{" "}
                    {deliverables.length || "—"}
                  </span>
                  <span>
                    <span className="text-slate-400">Deadline:</span>{" "}
                    {new Date(request.deadline).toLocaleDateString()}
                  </span>
                  <span className="capitalize">
                    <span className="text-slate-400">Status:</span>{" "}
                    {item?.status ?? "pending"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedRequest && (
        <CreatorRequestModal
          request={selectedRequest}
          onClose={() => setSelectedRequest(null)}
          onSuccess={() => {
            setSelectedRequest(null);
            fetchRequests().then(() => onRequestsUpdated?.());
          }}
        />
      )}
    </div>
  );
}
