import React, { useEffect, useState } from "react";
import {
  FileText,
  Calendar,
  Users,
  CheckCircle,
  XCircle,
  Clock,
  AlertCircle,
  ChevronDown,
  Filter,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { supabase } from "../../utils/supabase/client";
import { toast } from "sonner";
import { motion, AnimatePresence } from "motion/react";

interface CreatorRequest {
  id: string;
  dttracker_request_id: string;
  campaign_id: string | null;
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
  updated_at: string;
  campaigns?: {
    campaign_id: string;
    brand: string;
    title: string;
  } | null;
}

interface CreatorRequestItem {
  id: string;
  request_id: string;
  creator_id: string;
  status: "pending" | "accepted" | "declined" | "expired";
  responded_at: string | null;
  created_at: string;
  creators: {
    creator_id: string;
    display_name: string;
    email: string;
  };
}

interface RequestWithItems extends CreatorRequest {
  items: CreatorRequestItem[];
}

const REQUESTS_PER_PAGE = 10;

export const AdminRequestsPanel: React.FC = () => {
  const [requests, setRequests] = useState<RequestWithItems[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [urgencyFilter, setUrgencyFilter] = useState<string>("all");
  const [selectedRequest, setSelectedRequest] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(0);

  useEffect(() => {
    fetchRequests();
  }, []);

  const fetchRequests = async () => {
    setLoading(true);
    try {
      // Fetch all requests with campaign details
      const { data: requestsData, error: requestsError } = await supabase
        .from("creator_requests")
        .select(
          `
          *,
          campaigns:campaign_id (
            campaign_id,
            brand,
            title
          )
        `
        )
        .order("created_at", { ascending: false });

      if (requestsError) throw requestsError;

      // For each request, fetch its items with creator details
      const requestsWithItems = await Promise.all(
        (requestsData || []).map(async (request) => {
          const { data: itemsData, error: itemsError } = await supabase
            .from("creator_request_items")
            .select(
              `
              *,
              creators:creator_id (
                creator_id,
                display_name,
                email
              )
            `
            )
            .eq("request_id", request.id)
            .order("created_at", { ascending: true });

          if (itemsError) {
            console.error("Failed to fetch items for request:", request.id, itemsError);
            return { ...request, items: [] };
          }

          return {
            ...request,
            items: itemsData || [],
          };
        })
      );

      setRequests(requestsWithItems as RequestWithItems[]);
    } catch (error) {
      console.error("Failed to fetch creator requests:", error);
      toast.error("Failed to load creator requests");
    } finally {
      setLoading(false);
    }
  };

  const getStatusStats = (items: CreatorRequestItem[]) => {
    return {
      pending: items.filter((i) => i.status === "pending").length,
      accepted: items.filter((i) => i.status === "accepted").length,
      declined: items.filter((i) => i.status === "declined").length,
      expired: items.filter((i) => i.status === "expired").length,
    };
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pending":
        return "bg-amber-500/10 text-amber-400 border-amber-500/20";
      case "accepted":
        return "bg-emerald-500/10 text-emerald-400 border-emerald-500/20";
      case "declined":
        return "bg-red-500/10 text-red-400 border-red-500/20";
      case "expired":
        return "bg-slate-500/10 text-slate-400 border-slate-500/20";
      default:
        return "bg-white/5 text-slate-400 border-white/10";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "pending":
        return <Clock className="w-4 h-4" />;
      case "accepted":
        return <CheckCircle className="w-4 h-4" />;
      case "declined":
        return <XCircle className="w-4 h-4" />;
      case "expired":
        return <AlertCircle className="w-4 h-4" />;
      default:
        return <Clock className="w-4 h-4" />;
    }
  };

  const getUrgencyColor = (urgency: string) => {
    switch (urgency) {
      case "high":
        return "bg-red-500/10 text-red-400 border-red-500/20";
      case "medium":
        return "bg-amber-500/10 text-amber-400 border-amber-500/20";
      case "low":
        return "bg-blue-500/10 text-blue-400 border-blue-500/20";
      default:
        return "bg-white/5 text-slate-400 border-white/10";
    }
  };

  const filteredRequests = requests.filter((request) => {
    if (urgencyFilter !== "all" && request.urgency !== urgencyFilter) {
      return false;
    }

    if (statusFilter !== "all") {
      const stats = getStatusStats(request.items);
      if (statusFilter === "pending" && stats.pending === 0) return false;
      if (statusFilter === "accepted" && stats.accepted === 0) return false;
      if (statusFilter === "declined" && stats.declined === 0) return false;
    }

    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filteredRequests.length / REQUESTS_PER_PAGE));
  const currentPage = Math.min(page, totalPages - 1);
  const paginatedRequests = filteredRequests.slice(
    currentPage * REQUESTS_PER_PAGE,
    (currentPage + 1) * REQUESTS_PER_PAGE
  );

  // Reset to first page when filters change
  React.useEffect(() => {
    setPage(0);
  }, [statusFilter, urgencyFilter]);

  const selectedRequestData = requests.find((r) => r.id === selectedRequest);

  if (selectedRequest && selectedRequestData) {
    return (
      <div className="space-y-4">
        <button
          onClick={() => setSelectedRequest(null)}
          className="flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to all requests
        </button>

        <RequestDetailView request={selectedRequestData} onClose={() => setSelectedRequest(null)} onUpdate={fetchRequests} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header with filters */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold hidden lg:block">Creator Requests</h2>
          <p className="text-sm text-slate-400 mt-0 lg:mt-1">
            Review brand requests sent to creators
          </p>
        </div>
        <button
          onClick={() => setShowFilters(!showFilters)}
          className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm font-medium text-slate-300 hover:bg-white/10"
        >
          <Filter className="w-4 h-4" />
          Filters
          <ChevronDown
            className={`w-4 h-4 transition-transform ${showFilters ? "rotate-180" : ""}`}
          />
        </button>
      </div>

      {/* Filters panel */}
      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="bg-white/5 border border-white/10 rounded-lg p-4 overflow-hidden"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Status
                </label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white"
                >
                  <option value="all">All statuses</option>
                  <option value="pending">Has pending</option>
                  <option value="accepted">Has accepted</option>
                  <option value="declined">Has declined</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Urgency
                </label>
                <select
                  value={urgencyFilter}
                  onChange={(e) => setUrgencyFilter(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white"
                >
                  <option value="all">All urgencies</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stats summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white/5 border border-white/10 rounded-lg p-4">
          <p className="text-xs text-slate-400 mb-1">Total Requests</p>
          <p className="text-2xl font-bold">{requests.length}</p>
        </div>
        <div className="bg-white/5 border border-white/10 rounded-lg p-4">
          <p className="text-xs text-slate-400 mb-1">Total Creators</p>
          <p className="text-2xl font-bold">
            {requests.reduce((sum, r) => sum + r.items.length, 0)}
          </p>
        </div>
        <div className="bg-white/5 border border-white/10 rounded-lg p-4">
          <p className="text-xs text-slate-400 mb-1">Pending Responses</p>
          <p className="text-2xl font-bold text-amber-400">
            {requests.reduce(
              (sum, r) =>
                sum + r.items.filter((i) => i.status === "pending").length,
              0
            )}
          </p>
        </div>
        <div className="bg-white/5 border border-white/10 rounded-lg p-4">
          <p className="text-xs text-slate-400 mb-1">Accepted</p>
          <p className="text-2xl font-bold text-emerald-400">
            {requests.reduce(
              (sum, r) =>
                sum + r.items.filter((i) => i.status === "accepted").length,
              0
            )}
          </p>
        </div>
      </div>

      {/* Requests list */}
      {loading ? (
        <div className="text-center py-12 text-slate-400">
          Loading requests...
        </div>
      ) : filteredRequests.length === 0 ? (
        <div className="text-center py-12 text-slate-400">
          <FileText className="w-12 h-12 mx-auto mb-3 opacity-50" />
          <p className="font-medium">No requests found</p>
          <p className="text-sm mt-1">
            {statusFilter !== "all" || urgencyFilter !== "all"
              ? "Try adjusting your filters"
              : "Creator requests will appear here"}
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            {paginatedRequests.map((request) => {
            const stats = getStatusStats(request.items);
            const deadline = new Date(request.deadline);
            const isOverdue = deadline < new Date();

            return (
              <div
                key={request.id}
                className="bg-white/5 border border-white/10 rounded-lg p-4 hover:bg-white/10 transition-colors cursor-pointer"
                onClick={() => setSelectedRequest(request.id)}
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <h3 className="font-semibold text-white">
                        {request.campaigns?.brand || "Unknown Brand"} -{" "}
                        {request.campaigns?.title || "Unknown Campaign"}
                      </h3>
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-medium border ${getUrgencyColor(
                          request.urgency
                        )}`}
                      >
                        {request.urgency}
                      </span>
                    </div>
                    <p className="text-sm text-slate-400 mb-2">
                      {request.campaign_type.replace(/_/g, " ")} •{" "}
                      {request.posts_per_creator} post
                      {request.posts_per_creator > 1 ? "s" : ""} per creator
                    </p>
                    <p className="text-sm text-slate-300 line-clamp-2">
                      {request.campaign_brief}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <div
                      className={`flex items-center gap-1.5 text-xs ${
                        isOverdue ? "text-red-400" : "text-slate-400"
                      }`}
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      {deadline.toLocaleDateString()}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-slate-400">
                      <Users className="w-3.5 h-3.5" />
                      {request.items.length} creator
                      {request.items.length !== 1 ? "s" : ""}
                    </div>
                  </div>
                </div>

                {/* Status breakdown */}
                <div className="flex flex-wrap gap-2 pt-3 border-t border-white/10">
                  {stats.pending > 0 && (
                    <span className="flex items-center gap-1.5 px-2 py-1 rounded text-xs font-medium border bg-amber-500/10 text-amber-400 border-amber-500/20">
                      <Clock className="w-3.5 h-3.5" />
                      {stats.pending} pending
                    </span>
                  )}
                  {stats.accepted > 0 && (
                    <span className="flex items-center gap-1.5 px-2 py-1 rounded text-xs font-medium border bg-emerald-500/10 text-emerald-400 border-emerald-500/20">
                      <CheckCircle className="w-3.5 h-3.5" />
                      {stats.accepted} accepted
                    </span>
                  )}
                  {stats.declined > 0 && (
                    <span className="flex items-center gap-1.5 px-2 py-1 rounded text-xs font-medium border bg-red-500/10 text-red-400 border-red-500/20">
                      <XCircle className="w-3.5 h-3.5" />
                      {stats.declined} declined
                    </span>
                  )}
                  {stats.expired > 0 && (
                    <span className="flex items-center gap-1.5 px-2 py-1 rounded text-xs font-medium border bg-slate-500/10 text-slate-400 border-slate-500/20">
                      <AlertCircle className="w-3.5 h-3.5" />
                      {stats.expired} expired
                    </span>
                  )}
                </div>
              </div>
            );
          })}
          </div>

          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/10">
              <p className="text-sm text-slate-400">
                Page {currentPage + 1} of {totalPages}
                <span className="ml-2 text-slate-500">
                  ({filteredRequests.length} request{filteredRequests.length !== 1 ? "s" : ""})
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
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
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

// Detail view component
const RequestDetailView: React.FC<{
  request: RequestWithItems;
  onClose: () => void;
  onUpdate: () => void;
}> = ({ request, onClose, onUpdate }) => {
  const deadline = new Date(request.deadline);
  const isOverdue = deadline < new Date();
  const stats = getStatusStats(request.items);

  function getStatusStats(items: CreatorRequestItem[]) {
    return {
      pending: items.filter((i) => i.status === "pending").length,
      accepted: items.filter((i) => i.status === "accepted").length,
      declined: items.filter((i) => i.status === "declined").length,
      expired: items.filter((i) => i.status === "expired").length,
    };
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pending":
        return "bg-amber-500/10 text-amber-400 border-amber-500/20";
      case "accepted":
        return "bg-emerald-500/10 text-emerald-400 border-emerald-500/20";
      case "declined":
        return "bg-red-500/10 text-red-400 border-red-500/20";
      case "expired":
        return "bg-slate-500/10 text-slate-400 border-slate-500/20";
      default:
        return "bg-white/5 text-slate-400 border-white/10";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "pending":
        return <Clock className="w-4 h-4" />;
      case "accepted":
        return <CheckCircle className="w-4 h-4" />;
      case "declined":
        return <XCircle className="w-4 h-4" />;
      case "expired":
        return <AlertCircle className="w-4 h-4" />;
      default:
        return <Clock className="w-4 h-4" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Request header */}
      <div className="bg-white/5 border border-white/10 rounded-lg p-6">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h2 className="text-xl font-bold mb-2">
              {request.campaigns?.brand || "Unknown Brand"}
            </h2>
            <p className="text-lg text-slate-300">
              {request.campaigns?.title || "Unknown Campaign"}
            </p>
          </div>
          <span
            className={`px-3 py-1 rounded-lg text-sm font-medium border ${
              isOverdue
                ? "bg-red-500/10 text-red-400 border-red-500/20"
                : "bg-white/5 text-slate-300 border-white/10"
            }`}
          >
            {isOverdue ? "Overdue" : "Active"}
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
          <div>
            <p className="text-xs text-slate-400 mb-1">Campaign Type</p>
            <p className="text-sm font-medium">
              {request.campaign_type.replace(/_/g, " ")}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400 mb-1">Posts per Creator</p>
            <p className="text-sm font-medium">{request.posts_per_creator}</p>
          </div>
          <div>
            <p className="text-xs text-slate-400 mb-1">Usage Rights</p>
            <p className="text-sm font-medium">{request.usage_rights}</p>
          </div>
          <div>
            <p className="text-xs text-slate-400 mb-1">Deadline</p>
            <p className={`text-sm font-medium ${isOverdue ? "text-red-400" : ""}`}>
              {deadline.toLocaleDateString()}
            </p>
          </div>
        </div>

        <div className="mb-4">
          <p className="text-xs text-slate-400 mb-2">Campaign Brief</p>
          <p className="text-sm text-slate-200">{request.campaign_brief}</p>
        </div>

        {request.deliverables && request.deliverables.length > 0 && (
          <div className="mb-4">
            <p className="text-xs text-slate-400 mb-2">Deliverables</p>
            <ul className="space-y-1">
              {request.deliverables.map((deliverable, i) => (
                <li key={i} className="text-sm text-slate-200 flex items-start gap-2">
                  <span className="text-blue-400">•</span>
                  {deliverable}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="pt-4 border-t border-white/10">
          <p className="text-xs text-slate-400 mb-1">Contact Person</p>
          <p className="text-sm font-medium">{request.contact_person_name}</p>
          <p className="text-sm text-slate-400">{request.contact_person_email}</p>
          {request.contact_person_phone && (
            <p className="text-sm text-slate-400">{request.contact_person_phone}</p>
          )}
        </div>
      </div>

      {/* Response stats */}
      <div className="grid grid-cols-4 gap-3">
        <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-4">
          <p className="text-xs text-amber-400 mb-1">Pending</p>
          <p className="text-2xl font-bold text-amber-400">{stats.pending}</p>
        </div>
        <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-4">
          <p className="text-xs text-emerald-400 mb-1">Accepted</p>
          <p className="text-2xl font-bold text-emerald-400">{stats.accepted}</p>
        </div>
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4">
          <p className="text-xs text-red-400 mb-1">Declined</p>
          <p className="text-2xl font-bold text-red-400">{stats.declined}</p>
        </div>
        <div className="bg-slate-500/10 border border-slate-500/20 rounded-lg p-4">
          <p className="text-xs text-slate-400 mb-1">Expired</p>
          <p className="text-2xl font-bold text-slate-400">{stats.expired}</p>
        </div>
      </div>

      {/* Creators list */}
      <div className="bg-white/5 border border-white/10 rounded-lg p-6">
        <h3 className="text-lg font-semibold mb-4">
          Creators ({request.items.length})
        </h3>
        <div className="space-y-2">
          {request.items.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between p-3 bg-white/5 rounded-lg border border-white/10"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500/20 to-purple-500/20 border border-white/10 flex items-center justify-center">
                  <span className="text-sm font-bold">
                    {item.creators.display_name[0].toUpperCase()}
                  </span>
                </div>
                <div>
                  <p className="font-medium text-white">
                    {item.creators.display_name}
                  </p>
                  <p className="text-xs text-slate-400">{item.creators.email}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {item.responded_at && (
                  <p className="text-xs text-slate-400">
                    {new Date(item.responded_at).toLocaleDateString()}
                  </p>
                )}
                <span
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border ${getStatusColor(
                    item.status
                  )}`}
                >
                  {getStatusIcon(item.status)}
                  {item.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
