"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../utils/supabase/client";
import { CreatorRequestModal } from "./creator-request-modal";
import { toast } from "sonner";

interface CreatorRequest {
  id: string;
  dttracker_request_id: string;
  campaign_type: string;
  campaign_brief: string;
  deliverables: string[];
  posts_per_creator: number;
  usage_rights: string;
  deadline: string;
  urgency: string;
  contact_person_name: string;
  contact_person_email: string;
  contact_person_phone: string | null;
  total_creators: number;
  created_at: string;
  creator_request_items: {
    id: string;
    status: string;
    quoted_amount: number | null;
    response_message: string | null;
    responded_at: string | null;
  }[];
}

interface CreatorRequestsListProps {
  userId?: string;
  onRequestsUpdated?: () => void;
  onPendingCountChange?: (count: number) => void;
}

export function CreatorRequestsList({
  userId: _userId,
  onRequestsUpdated,
  onPendingCountChange,
}: CreatorRequestsListProps = {}) {
  const [requests, setRequests] = useState<CreatorRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRequest, setSelectedRequest] = useState<CreatorRequest | null>(
    null,
  );
  const [filter, setFilter] = useState<
    "all" | "pending" | "accepted" | "declined"
  >("all");
  const [seeding, setSeeding] = useState(false);
  const [seedError, setSeedError] = useState("");

  const fetchRequests = async () => {
    try {
      setLoading(true);

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        console.error("No authenticated user");
        return;
      }

      const { data, error } = await supabase
        .from("creator_requests")
        .select(
          `
          *,
          creator_request_items!inner(
            id,
            status,
            quoted_amount,
            response_message,
            responded_at
          )
        `,
        )
        .eq("creator_request_items.creator_id", user.id)
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching creator requests:", error);
        return;
      }

      setRequests(data || []);
    } catch (error) {
      console.error("Error:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const pendingCount = requests.filter(
    (r) => r.creator_request_items[0]?.status === "pending",
  ).length;

  useEffect(() => {
    onPendingCountChange?.(pendingCount);
  }, [pendingCount, onPendingCountChange]);

  const handleSeedDemo = async () => {
    setSeedError("");
    setSeeding(true);
    try {
      const { data, error } = await supabase.rpc("seed_demo_requests");
      if (error) {
        setSeedError(error.message);
        toast.error(error.message);
        return;
      }
      const res =
        (data as { ok?: boolean; error?: string; message?: string }) ?? {};
      if (res.ok) {
        toast.success(res.message ?? "Demo requests loaded");
        await fetchRequests();
        onRequestsUpdated?.();
      } else {
        const errMsg = res.error ?? "Failed to load demo requests";
        setSeedError(errMsg);
        toast.error(errMsg);
      }
    } finally {
      setSeeding(false);
    }
  };

  const filteredRequests = requests.filter((request) => {
    if (filter === "all") return true;
    return request.creator_request_items[0]?.status === filter;
  });

  const getUrgencyColor = (urgency: string) => {
    switch (urgency.toLowerCase()) {
      case "high":
        return "bg-red-600/20 text-red-400 border-red-600/30";
      case "medium":
        return "bg-yellow-600/20 text-yellow-400 border-yellow-600/30";
      case "low":
        return "bg-green-600/20 text-green-400 border-green-600/30";
      default:
        return "bg-slate-600/20 text-slate-400 border-slate-600/30";
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pending":
        return "bg-blue-600/20 text-blue-400";
      case "accepted":
        return "bg-green-600/20 text-green-400";
      case "declined":
        return "bg-slate-600/20 text-slate-400";
      case "expired":
        return "bg-red-600/20 text-red-400";
      default:
        return "bg-slate-600/20 text-slate-400";
    }
  };

  const getDaysRemaining = (deadline: string) => {
    const deadlineDate = new Date(deadline);
    const today = new Date();
    const diffTime = deadlineDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-4 p-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Campaign Requests</h2>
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

      {/* Filters */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        <button
          onClick={() => setFilter("all")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
            filter === "all"
              ? "bg-purple-600 text-white"
              : "bg-white/[0.05] text-slate-300 hover:bg-white/[0.1]"
          }`}
        >
          All ({requests.length})
        </button>
        <button
          onClick={() => setFilter("pending")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
            filter === "pending"
              ? "bg-purple-600 text-white"
              : "bg-white/[0.05] text-slate-300 hover:bg-white/[0.1]"
          }`}
        >
          Pending ({pendingCount})
        </button>
        <button
          onClick={() => setFilter("accepted")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
            filter === "accepted"
              ? "bg-purple-600 text-white"
              : "bg-white/[0.05] text-slate-300 hover:bg-white/[0.1]"
          }`}
        >
          Accepted
        </button>
        <button
          onClick={() => setFilter("declined")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
            filter === "declined"
              ? "bg-purple-600 text-white"
              : "bg-white/[0.05] text-slate-300 hover:bg-white/[0.1]"
          }`}
        >
          Declined
        </button>
      </div>

      {/* Request Cards */}
      {filteredRequests.length === 0 ? (
        <div className="text-center py-12 bg-white/[0.02] rounded-lg border-2 border-dashed border-white/[0.1]">
          <svg
            className="mx-auto h-12 w-12 text-slate-600"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"
            />
          </svg>
          <h3 className="mt-2 text-sm font-medium text-white">
            No requests found
          </h3>
          <p className="mt-1 text-sm text-slate-400">
            {filter === "all"
              ? "You don't have any campaign requests yet."
              : `No ${filter} requests.`}
          </p>
          {filter === "all" && (
            <>
              {seedError && (
                <p className="mt-3 text-sm text-red-400 max-w-md mx-auto">
                  {seedError}
                </p>
              )}
              <button
                type="button"
                onClick={handleSeedDemo}
                disabled={seeding}
                className="mt-4 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-purple-600 text-white rounded-lg text-sm font-semibold hover:bg-purple-500 disabled:opacity-50 transition-colors"
              >
                {seeding ? "Loading…" : "Load demo requests"}
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredRequests.map((request) => {
            const item = request.creator_request_items[0];
            const daysRemaining = getDaysRemaining(request.deadline);
            const isUrgent = daysRemaining <= 3;

            return (
              <div
                key={request.id}
                onClick={() => setSelectedRequest(request)}
                className="bg-[#0D0D0D] border border-white/[0.08] rounded-lg p-6 hover:bg-[#111] transition-colors cursor-pointer"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <h3 className="text-lg font-semibold text-white">
                        {request.campaign_type}
                      </h3>
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-medium border ${getUrgencyColor(
                          request.urgency,
                        )}`}
                      >
                        {request.urgency} priority
                      </span>
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(
                          item.status,
                        )}`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <p className="text-slate-400 text-sm line-clamp-2">
                      {request.campaign_brief}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div>
                    <p className="text-xs text-slate-500">Deliverables</p>
                    <p className="text-sm font-medium text-white">
                      {request.deliverables.length} items •{" "}
                      {request.posts_per_creator} posts
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Deadline</p>
                    <p
                      className={`text-sm font-medium ${
                        isUrgent ? "text-red-400" : "text-white"
                      }`}
                    >
                      {new Date(request.deadline).toLocaleDateString()} (
                      {daysRemaining} days)
                    </p>
                  </div>
                </div>

                {item.status === "accepted" && item.quoted_amount && (
                  <div className="bg-green-600/10 border border-green-600/20 rounded-lg p-3 mb-4">
                    <p className="text-xs text-green-400 mb-1">Your Quote</p>
                    <p className="text-lg font-bold text-green-300">
                      ₦{item.quoted_amount.toLocaleString()}
                    </p>
                    {item.response_message && (
                      <p className="text-sm text-green-400 mt-1">
                        "{item.response_message}"
                      </p>
                    )}
                  </div>
                )}

                {item.status === "pending" && (
                  <div className="flex gap-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedRequest(request);
                      }}
                      className="flex-1 bg-purple-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-purple-700 transition-colors"
                    >
                      Submit Quote
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedRequest(request);
                      }}
                      className="px-4 py-2 border border-white/[0.1] text-slate-300 rounded-lg font-medium hover:bg-white/[0.05] transition-colors"
                    >
                      Decline
                    </button>
                  </div>
                )}

                <div className="mt-4 pt-4 border-t border-white/[0.08]">
                  <p className="text-xs text-slate-500">
                    Contact: {request.contact_person_name} •{" "}
                    {request.contact_person_email}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Request Details Modal */}
      {selectedRequest && (
        <CreatorRequestModal
          request={selectedRequest}
          onClose={() => setSelectedRequest(null)}
          onSuccess={() => {
            setSelectedRequest(null);
            fetchRequests();
          }}
        />
      )}
    </div>
  );
}
