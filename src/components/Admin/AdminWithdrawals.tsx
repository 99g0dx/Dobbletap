import React, { useEffect, useState, useCallback } from "react";
import { Wallet, Loader2, CheckCircle2 } from "lucide-react";
import { supabase } from "../../utils/supabase/client";
import { formatCurrency } from "../../utils/currency";
import { toast } from "sonner";

const ADMIN_FUNCTION_BASE = `${
  import.meta.env.VITE_SUPABASE_URL
}/functions/v1/make-server-8061e72e`;
const ADMIN_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? "";

interface WithdrawalRow {
  id: string;
  user_id: string;
  amount: number;
  currency: string;
  status: string;
  paystack_reference: string | null;
  note: string | null;
  created_at: string;
  processed_at: string | null;
  bank?: {
    bank_name: string;
    account_number: string;
    account_name: string;
  } | null;
  profile?: {
    full_name: string | null;
    email: string | null;
  } | null;
}

export const AdminWithdrawals: React.FC = () => {
  const [withdrawals, setWithdrawals] = useState<WithdrawalRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [withdrawalModeManual, setWithdrawalModeManual] = useState(true);
  const [modeLoading, setModeLoading] = useState(false);
  const [modeSaving, setModeSaving] = useState(false);

  const fetchWithdrawalMode = useCallback(async () => {
    setModeLoading(true);
    try {
      const { data } = await supabase
        .from("platform_settings")
        .select("value")
        .eq("key", "withdrawal_mode")
        .maybeSingle();
      const manual = (data?.value as { manual?: boolean } | null)?.manual;
      setWithdrawalModeManual(manual !== false);
    } catch {
      setWithdrawalModeManual(true);
    } finally {
      setModeLoading(false);
    }
  }, []);

  const setWithdrawalMode = useCallback(async (manual: boolean) => {
    setModeSaving(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) {
        toast.error("Not authenticated");
        return;
      }
      const res = await fetch(
        `${ADMIN_FUNCTION_BASE}/admin/settings/withdrawal-mode`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            apikey: ADMIN_ANON_KEY,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ manual }),
        }
      );
      const result = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(result?.error ?? "Failed to update setting");
        return;
      }
      setWithdrawalModeManual(result.manual !== false);
      toast.success(
        result.manual
          ? "Payout mode set to Manual (you pay from bank)"
          : "Payout mode set to Automatic (Paystack balance)"
      );
    } catch (err) {
      console.error("Withdrawal mode update error:", err);
      toast.error("Failed to update setting");
    } finally {
      setModeSaving(false);
    }
  }, []);

  useEffect(() => {
    fetchWithdrawalMode();
  }, [fetchWithdrawalMode]);

  const fetchWithdrawals = useCallback(async () => {
    setLoading(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) {
        toast.error("Not authenticated");
        return;
      }
      const res = await fetch(
        `${ADMIN_FUNCTION_BASE}/admin/withdrawals?status=pending`,
        {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            apikey: ADMIN_ANON_KEY,
          },
        }
      );
      const result = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(result?.error ?? "Failed to load withdrawals");
        setWithdrawals([]);
        return;
      }
      setWithdrawals(result.withdrawals ?? []);
    } catch (err) {
      console.error("Admin withdrawals fetch error:", err);
      toast.error("Failed to load withdrawals");
      setWithdrawals([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWithdrawals();
  }, [fetchWithdrawals]);

  const handleMarkPaid = async (id: string) => {
    setCompletingId(id);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) {
        toast.error("Not authenticated");
        return;
      }
      const res = await fetch(
        `${ADMIN_FUNCTION_BASE}/admin/withdrawals/${id}/complete`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            apikey: ADMIN_ANON_KEY,
            "Content-Type": "application/json",
          },
        }
      );
      const result = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(result?.error ?? "Failed to mark as paid");
        return;
      }
      toast.success("Withdrawal marked as paid");
      setWithdrawals((prev) => prev.filter((w) => w.id !== id));
    } catch (err) {
      console.error("Mark paid error:", err);
      toast.error("Failed to mark as paid");
    } finally {
      setCompletingId(null);
    }
  };

  const maskAccount = (num: string) =>
    num.length <= 4 ? num : `****${num.slice(-4)}`;

  return (
    <div className="p-4 sm:p-6 max-w-4xl">
      <div className="flex items-center gap-2 mb-6">
        <Wallet className="w-6 h-6 text-slate-400" />
        <h1 className="text-xl font-semibold text-white">
          Withdrawals
        </h1>
      </div>

      <div className="mb-6 p-4 rounded-lg border border-white/10 bg-white/[0.02]">
        <div className="text-sm font-medium text-white mb-2">
          Payout mode
        </div>
        <p className="text-sm text-slate-400 mb-3">
          Manual: you pay creators from your bank, then mark as paid below.
          Automatic: Paystack pays from your Paystack balance when creators withdraw.
        </p>
        {modeLoading ? (
          <div className="flex items-center gap-2 text-slate-500 text-sm">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading…
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={() => setWithdrawalMode(true)}
              disabled={modeSaving}
              className={`w-full sm:w-auto px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 min-h-[44px] ${
                withdrawalModeManual
                  ? "bg-emerald-600 text-white"
                  : "bg-white/10 text-slate-400 hover:bg-white/15"
              }`}
            >
              Manual
            </button>
            <button
              type="button"
              onClick={() => setWithdrawalMode(false)}
              disabled={modeSaving}
              className={`w-full sm:w-auto px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 min-h-[44px] ${
                !withdrawalModeManual
                  ? "bg-emerald-600 text-white"
                  : "bg-white/10 text-slate-400 hover:bg-white/15"
              }`}
            >
              Automatic (Paystack)
            </button>
          </div>
        )}
      </div>

      <div className="text-sm font-medium text-white mb-2">
        Pending withdrawals
      </div>
      <p className="text-sm text-slate-400 mb-6">
        When payout mode is Manual: pay creators (e.g. bank transfer), then mark
        as paid below.
      </p>

      {loading ? (
        <div className="flex items-center gap-2 text-slate-400">
          <Loader2 className="w-5 h-5 animate-spin" />
          Loading…
        </div>
      ) : withdrawals.length === 0 ? (
        <div className="rounded-lg border border-white/10 bg-white/[0.02] p-8 text-center text-slate-400">
          No pending withdrawals.
        </div>
      ) : (
        <ul className="space-y-4">
          {withdrawals.map((w) => (
            <li
              key={w.id}
              className="rounded-lg border border-white/10 bg-white/[0.02] p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="font-medium text-white">
                  {formatCurrency(w.amount, w.currency as "NGN")}
                </div>
                <div className="text-sm text-slate-400">
                  {w.profile?.full_name || w.profile?.email || w.user_id}
                  {w.profile?.email && (
                    <span className="ml-2">({w.profile.email})</span>
                  )}
                </div>
                {w.bank && (
                  <div className="text-sm text-slate-500">
                    {w.bank.bank_name} · {w.bank.account_name} ·{" "}
                    {maskAccount(w.bank.account_number)}
                  </div>
                )}
                <div className="text-xs text-slate-500">
                  {new Date(w.created_at).toLocaleString()}
                  {w.note && ` · ${w.note}`}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleMarkPaid(w.id)}
                disabled={completingId === w.id}
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-500 disabled:opacity-50 flex-shrink-0"
              >
                {completingId === w.id ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                Mark as paid
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
