import React, { useState, useCallback } from "react";
import { Wallet, Loader2, CheckCircle2, Inbox, RefreshCw } from "lucide-react";
import { motion } from "motion/react";
import { supabase } from "../../utils/supabase/client";
import { formatCurrency } from "../../utils/currency";
import { toast } from "sonner";
import { useAdminWithdrawals, adminFetch } from "../../hooks/useAdminData";
import { WithdrawalListSkeleton } from "./AdminSkeletons";

const fadeUp = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.25 },
};

export const AdminWithdrawals: React.FC = () => {
  const { data: rawWithdrawals, isLoading, isFetching, refetch } = useAdminWithdrawals();
  const refreshing = isLoading || isFetching;
  const withdrawals = rawWithdrawals ?? [];
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [withdrawalModeManual, setWithdrawalModeManual] = useState(true);
  const [modeLoading, setModeLoading] = useState(false);
  const [modeSaving, setModeSaving] = useState(false);

  // Fetch withdrawal mode on mount
  React.useEffect(() => {
    (async () => {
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
    })();
  }, []);

  const setWithdrawalMode = useCallback(async (manual: boolean) => {
    setModeSaving(true);
    try {
      const result = await adminFetch<{ manual?: boolean }>(
        "/admin/settings/withdrawal-mode",
        {
          method: "PATCH",
          body: JSON.stringify({ manual }),
        },
      );
      setWithdrawalModeManual(result.manual !== false);
      toast.success(
        result.manual
          ? "Payout mode set to Manual (you pay from bank)"
          : "Payout mode set to Automatic (Paystack balance)",
      );
    } catch (err) {
      console.error("Withdrawal mode update error:", err);
      toast.error("Failed to update setting");
    } finally {
      setModeSaving(false);
    }
  }, []);

  const handleMarkPaid = async (id: string) => {
    setCompletingId(id);
    try {
      await adminFetch(`/admin/withdrawals/${id}/complete`, { method: "POST" });
      toast.success("Withdrawal marked as paid");
      refetch();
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
    <div className="max-w-4xl space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight hidden lg:block">Withdrawals</h1>
          <p className="text-sm text-white/40 mt-0 lg:mt-1 hidden lg:block">
            Manage payout mode and pending withdrawal requests.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-end min-h-[44px]">
        <button
          type="button"
          onClick={() => void refetch()}
          disabled={refreshing}
          className="inline-flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/40 border border-white/[0.08] px-4 py-2.5 rounded-lg hover:border-white/20 hover:text-white/60 disabled:opacity-40 flex-shrink-0 min-h-[44px] transition-all"
        >
          {refreshing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
          {refreshing ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      {/* Payout mode */}
      <motion.div
        {...fadeUp}
        className="p-5 rounded-xl border border-white/[0.06] bg-white/[0.02]"
      >
        <h3 className="text-sm font-semibold text-white mb-1">Payout Mode</h3>
        <p className="text-xs text-white/40 mb-4">
          Manual: you pay creators from your bank, then mark as paid below.
          Automatic: Paystack pays from your balance when creators withdraw.
        </p>
        {modeLoading ? (
          <div className="flex items-center gap-2 text-white/30 text-sm">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading…
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={() => setWithdrawalMode(true)}
              disabled={modeSaving}
              className={`w-full sm:w-auto px-4 py-2.5 rounded-lg text-sm font-medium transition-all disabled:opacity-50 min-h-[44px] text-center truncate ${
                withdrawalModeManual
                  ? "bg-emerald-600 text-white shadow-lg shadow-emerald-500/20"
                  : "bg-white/10 text-white/40 hover:bg-white/15"
              }`}
            >
              Manual Payouts
            </button>
            <button
              type="button"
              onClick={() => setWithdrawalMode(false)}
              disabled={modeSaving}
              className={`w-full sm:w-auto px-4 py-2.5 rounded-lg text-sm font-medium transition-all disabled:opacity-50 min-h-[44px] text-center truncate ${
                !withdrawalModeManual
                  ? "bg-emerald-600 text-white shadow-lg shadow-emerald-500/20"
                  : "bg-white/10 text-white/40 hover:bg-white/15"
              }`}
            >
              <span className="truncate">Automatic (Paystack)</span>
            </button>
          </div>
        )}
      </motion.div>

      {/* Pending withdrawals */}
      <div>
        <h3 className="text-sm font-semibold text-white mb-1">
          Pending Withdrawals
          {!isLoading && withdrawals.length > 0 && (
            <span className="ml-2 text-xs font-normal text-white/30">
              ({withdrawals.length})
            </span>
          )}
        </h3>
        <p className="text-xs text-white/40 mb-4">
          When payout mode is Manual: pay creators (e.g. bank transfer), then mark as paid below.
        </p>

        {isLoading ? (
          <WithdrawalListSkeleton count={3} />
        ) : withdrawals.length === 0 ? (
          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-12 text-center">
            <Inbox className="w-10 h-10 text-white/10 mx-auto mb-3" />
            <p className="text-sm text-white/30">No pending withdrawals.</p>
          </div>
        ) : (
          <motion.ul {...fadeUp} className="space-y-3">
            {withdrawals.map((w) => (
              <li
                key={w.id}
                className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 hover:bg-white/[0.04] transition-colors"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="text-lg font-semibold text-white truncate">
                    {formatCurrency(w.amount, w.currency as "NGN")}
                  </div>
                  <div className="text-sm text-white/50 truncate">
                    {w.profile?.full_name || w.profile?.email || w.user_id}
                    {w.profile?.email && (
                      <span className="ml-2 text-white/30 truncate">({w.profile.email})</span>
                    )}
                  </div>
                  {w.bank && (
                    <div className="text-sm text-white/30 truncate">
                      {w.bank.bank_name} · {w.bank.account_name} · {maskAccount(w.bank.account_number)}
                    </div>
                  )}
                  <div className="text-xs text-white/25 truncate">
                    {new Date(w.created_at).toLocaleString()}
                    {w.note && ` · ${w.note}`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleMarkPaid(w.id)}
                  disabled={completingId === w.id}
                  className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-500 disabled:opacity-50 flex-shrink-0 transition-colors"
                >
                  {completingId === w.id ? (
                    <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                  )}
                  <span className="truncate whitespace-nowrap">Mark Paid</span>
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </div>
    </div>
  );
};
