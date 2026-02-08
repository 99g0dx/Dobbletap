import { useMemo, useState } from "react";
import { toast } from "sonner";
import { supabase } from "../utils/supabase/client";

interface CreatorRequestModalProps {
  request: any;
  onClose: () => void;
  onSuccess: () => void;
}

export function CreatorRequestModal({
  request,
  onClose,
  onSuccess,
}: CreatorRequestModalProps) {
  const [mode, setMode] = useState<"view" | "accept" | "decline">("view");
  const [quotedAmount, setQuotedAmount] = useState("");
  const [responseMessage, setResponseMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);

  const item = request.creator_request_items[0];
  const isPending = item?.status === "pending";

  const daysRemaining = useMemo(() => {
    const deadlineDate = new Date(request.deadline);
    const today = new Date();
    const diffTime = deadlineDate.getTime() - today.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }, [request.deadline]);

  const isUrgent = daysRemaining <= 3;

  const submitResponse = async (payload: Record<string, unknown>) => {
    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData?.session?.access_token;
    if (!accessToken) throw new Error("Not authenticated");

    const url = `${
      import.meta.env.VITE_SUPABASE_URL
    }/functions/v1/make-server-8061e72e/creator-requests/${item.id}/respond`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
        apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
      },
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => ({}))) as {
      error?: string;
      warning?: string;
    };
    if (!res.ok) {
      throw new Error(data.error || "Failed to submit response");
    }
    if (data.warning) {
      toast.warning(data.warning);
    }
  };

  const handleSubmitQuote = async () => {
    if (!quotedAmount || Number(quotedAmount) <= 0) {
      toast.error("Please enter a valid quote amount");
      return;
    }
    if (!agreedToTerms) {
      toast.error("Please agree to the usage rights and deliverables");
      return;
    }

    setLoading(true);
    try {
      await submitResponse({
        status: "accepted",
        quoted_amount: Number(quotedAmount),
        response_message: responseMessage || null,
      });
      toast.success("Quote submitted successfully!");
      onSuccess();
    } catch (error: any) {
      console.error("Error submitting quote:", error);
      toast.error(error.message || "Failed to submit quote");
    } finally {
      setLoading(false);
    }
  };

  const handleDecline = async () => {
    setLoading(true);
    try {
      await submitResponse({
        status: "declined",
        response_message: responseMessage || null,
      });
      toast.success("Request declined");
      onSuccess();
    } catch (error: any) {
      console.error("Error declining request:", error);
      toast.error(error.message || "Failed to decline request");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-[#0D0D0D] text-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-white/10">
        {/* Header */}
        <div className="sticky top-0 bg-[#0D0D0D] border-b border-white/10 px-6 py-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">Campaign Request Details</h2>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white transition-colors"
          >
            ✕
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Campaign Type & Status */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <h3 className="text-2xl font-bold capitalize">
                {request.campaign_type}
              </h3>
              <span
                className={`px-3 py-1 rounded-full text-sm font-medium ${
                  request.urgency === "high"
                    ? "bg-red-500/15 text-red-300 border border-red-500/30"
                    : request.urgency === "medium"
                    ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                    : "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                }`}
              >
                {request.urgency} priority
              </span>
            </div>
          </div>

          {/* Campaign Brief */}
          <div>
            <h4 className="text-sm font-medium text-slate-300 mb-2">
              Campaign Brief
            </h4>
            <p className="text-slate-100 whitespace-pre-wrap">
              {request.campaign_brief}
            </p>
          </div>

          {/* Deliverables */}
          <div>
            <h4 className="text-sm font-medium text-slate-300 mb-2">
              Deliverables
            </h4>
            <ul className="space-y-2">
              {(request.deliverables || []).map(
                (deliverable: string, index: number) => (
                  <li key={index} className="flex items-start gap-2">
                    <span className="mt-0.5 text-purple-400">•</span>
                    <span className="text-slate-100">{deliverable}</span>
                  </li>
                )
              )}
            </ul>
          </div>

          {/* Details Grid */}
          <div className="grid grid-cols-2 gap-4 p-4 bg-white/5 rounded-lg">
            <div>
              <p className="text-xs text-slate-400 mb-1">
                Posts per Creator
              </p>
              <p className="text-lg font-semibold text-white">
                {request.posts_per_creator}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Deadline</p>
              <p
                className={`text-lg font-semibold ${
                  isUrgent ? "text-red-400" : "text-white"
                }`}
              >
                {new Date(request.deadline).toLocaleDateString()}
              </p>
              <p className="text-xs text-slate-400">
                {daysRemaining} days remaining
              </p>
            </div>
            <div className="col-span-2">
              <p className="text-xs text-slate-400 mb-1">Usage Rights</p>
              <p className="text-sm text-slate-100">
                {request.usage_rights}
              </p>
            </div>
          </div>

          {/* Contact Person */}
          <div className="border-t border-white/10 pt-4">
            <h4 className="text-sm font-medium text-slate-300 mb-2">
              Brand Contact
            </h4>
            <div className="space-y-1 text-sm">
              <p className="text-slate-100">
                <span className="font-medium">Name:</span>{" "}
                {request.contact_person_name}
              </p>
              <p className="text-slate-100">
                <span className="font-medium">Email:</span>{" "}
                {request.contact_person_email}
              </p>
              {request.contact_person_phone && (
                <p className="text-slate-100">
                  <span className="font-medium">Phone:</span>{" "}
                  {request.contact_person_phone}
                </p>
              )}
            </div>
          </div>

          {/* Already Responded */}
          {!isPending && (
            <div className="p-4 rounded-lg bg-white/5 border border-white/10">
              <p className="text-sm font-medium mb-2">
                {item.status === "accepted" ? "Your Quote" : "Status"}
              </p>
              {item.status === "accepted" && item.quoted_amount && (
                <p className="text-2xl font-bold text-green-300 mb-2">
                  ₦{item.quoted_amount.toLocaleString()}
                </p>
              )}
              <p className="text-sm text-slate-200 capitalize">
                {item.status}
              </p>
              {item.response_message && (
                <p className="text-sm text-slate-300 mt-2 italic">
                  "{item.response_message}"
                </p>
              )}
              {item.responded_at && (
                <p className="text-xs text-slate-400 mt-2">
                  Responded on{" "}
                  {new Date(item.responded_at).toLocaleString()}
                </p>
              )}
            </div>
          )}

          {isPending && (
            <>
              {/* Actions */}
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setMode("accept")}
                  className={`px-4 py-2 rounded-lg text-sm font-medium ${
                    mode === "accept"
                      ? "bg-green-500 text-black"
                      : "bg-white/10 text-slate-200 hover:bg-white/20"
                  }`}
                >
                  Accept & Quote
                </button>
                <button
                  onClick={() => setMode("decline")}
                  className={`px-4 py-2 rounded-lg text-sm font-medium ${
                    mode === "decline"
                      ? "bg-red-500 text-black"
                      : "bg-white/10 text-slate-200 hover:bg-white/20"
                  }`}
                >
                  Decline
                </button>
              </div>

              {mode !== "view" && (
                <div className="space-y-4">
                  {mode === "accept" && (
                    <div>
                      <label className="block text-sm font-medium text-slate-300 mb-2">
                        Your Quote (₦)
                      </label>
                      <input
                        type="number"
                        value={quotedAmount}
                        onChange={(e) => setQuotedAmount(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-white"
                        placeholder="Enter your quote"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">
                      Message (Optional)
                    </label>
                    <textarea
                      value={responseMessage}
                      onChange={(e) => setResponseMessage(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-white"
                      rows={3}
                      placeholder="Add a message..."
                    />
                  </div>

                  {mode === "accept" && (
                    <label className="flex items-center gap-2 text-sm text-slate-300">
                      <input
                        type="checkbox"
                        checked={agreedToTerms}
                        onChange={(e) => setAgreedToTerms(e.target.checked)}
                      />
                      I agree to the usage rights and deliverables
                    </label>
                  )}

                  <div className="flex gap-2">
                    {mode === "accept" ? (
                      <button
                        onClick={handleSubmitQuote}
                        disabled={loading}
                        className="px-4 py-2 bg-purple-600 text-white rounded-lg text-sm font-medium disabled:opacity-50"
                      >
                        {loading ? "Submitting..." : "Submit Quote"}
                      </button>
                    ) : (
                      <button
                        onClick={handleDecline}
                        disabled={loading}
                        className="px-4 py-2 bg-red-500 text-white rounded-lg text-sm font-medium disabled:opacity-50"
                      >
                        {loading ? "Declining..." : "Confirm Decline"}
                      </button>
                    )}
                    <button
                      onClick={() => setMode("view")}
                      className="px-4 py-2 bg-white/10 text-slate-200 rounded-lg text-sm font-medium"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
