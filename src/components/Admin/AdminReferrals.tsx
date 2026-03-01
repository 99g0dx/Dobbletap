import React from "react";
import { UserPlus, Users, Wallet, Link2, RefreshCw, Loader2 } from "lucide-react";
import { motion } from "motion/react";
import { formatCurrency } from "../../utils/currency";
import { useAdminReferrals } from "../../hooks/useAdminData";
import { MetricCardSkeleton, TableRowSkeleton } from "./AdminSkeletons";
import { PageHeader } from "./PageHeader";

const fadeUp = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.25 },
};

export const AdminReferrals: React.FC = () => {
  const { data, isLoading, isFetching, error, refetch } = useAdminReferrals();
  const refreshing = isLoading || isFetching;

  const cards = [
    {
      label: "Total Referrals",
      value: data?.totalReferrals ?? 0,
      icon: UserPlus,
      color: "text-blue-400",
      bg: "bg-blue-500/10",
    },
    {
      label: "Total Referrers",
      value: data?.totalReferrers ?? 0,
      icon: Users,
      color: "text-emerald-400",
      bg: "bg-emerald-500/10",
    },
    {
      label: "Total Earnings",
      value: formatCurrency(data?.totalEarnings ?? 0),
      icon: Wallet,
      color: "text-amber-400",
      bg: "bg-amber-500/10",
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        title="Referrals"
        subtitle="Platform-wide referral stats and list."
        action={
          <button
            type="button"
            onClick={() => void refetch()}
            disabled={refreshing}
            className="inline-flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/40 border border-white/[0.08] px-4 py-2.5 rounded-lg hover:border-white/20 hover:text-white/60 disabled:opacity-40 min-h-[44px] transition-all"
          >
            {refreshing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            {refreshing ? "Refreshing…" : "Refresh"}
          </button>
        }
      />

      {isLoading ? (
        <div className="space-y-6">
          <MetricCardSkeleton count={3} />
          <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl overflow-hidden">
            <div className="px-5 pt-5 pb-2">
              <div className="h-5 w-24 bg-white/[0.06] rounded animate-pulse" />
            </div>
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="text-white/30 text-[11px] uppercase tracking-wider border-b border-white/[0.08]">
                  <th className="px-4 py-2">Referrer</th>
                  <th className="px-4 py-2">Referred</th>
                  <th className="px-4 py-2">Status</th>
                  <th className="px-4 py-2">Date</th>
                  <th className="px-4 py-2 text-right">Earnings</th>
                </tr>
              </thead>
              <tbody>
                <TableRowSkeleton rows={5} cols={5} />
              </tbody>
            </table>
          </div>
        </div>
      ) : error ? (
        <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-8 text-center">
          <Link2 className="w-10 h-10 text-white/10 mx-auto mb-3" />
          <p className="text-sm text-white/40">{error instanceof Error ? error.message : "Failed to load referrals"}</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-4 text-xs text-blue-400 hover:text-blue-300 underline underline-offset-2 transition-colors"
          >
            Try again
          </button>
        </div>
      ) : (
        <motion.div {...fadeUp} className="space-y-6">
          {/* Summary cards */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {cards.map((card, i) => {
              const Icon = card.icon;
              return (
                <div
                  key={i}
                  className="bg-white/[0.02] border border-white/[0.06] rounded-xl p-4 sm:p-5 hover:bg-white/[0.04] transition-colors min-w-0"
                >
                  <div className="flex items-center gap-3 mb-2 min-w-0">
                    <div className={`w-9 h-9 rounded-lg ${card.bg} flex items-center justify-center shrink-0`}>
                      <Icon className={`w-[18px] h-[18px] ${card.color}`} />
                    </div>
                    <p className="text-xs uppercase tracking-wide text-white/40 font-medium truncate">
                      {card.label}
                    </p>
                  </div>
                  <p className="text-xl sm:text-2xl font-semibold truncate tabular-nums">{card.value}</p>
                </div>
              );
            })}
          </section>

          {/* Referral table */}
          <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl overflow-hidden">
            <h3 className="text-sm font-semibold px-4 sm:px-5 pt-5 pb-3 truncate">Referral List</h3>
            <div className="overflow-x-auto no-scrollbar">
              <table className="w-full text-left text-sm min-w-[520px]">
                <thead>
                  <tr className="text-white/30 text-[11px] uppercase tracking-wider border-b border-white/[0.08]">
                    <th className="px-3 sm:px-4 py-2.5 whitespace-nowrap">Referrer</th>
                    <th className="px-3 sm:px-4 py-2.5 whitespace-nowrap">Referred</th>
                    <th className="px-3 sm:px-4 py-2.5 whitespace-nowrap">Status</th>
                    <th className="px-3 sm:px-4 py-2.5 whitespace-nowrap">Date</th>
                    <th className="px-3 sm:px-4 py-2.5 text-right whitespace-nowrap">Earnings</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  {!data?.referrals?.length ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-12 text-center">
                        <Link2 className="w-8 h-8 text-white/10 mx-auto mb-2" />
                        <p className="text-sm text-white/30">No referrals yet.</p>
                      </td>
                    </tr>
                  ) : (
                    data.referrals.map((r) => (
                      <tr key={r.id} className="hover:bg-white/[0.03] transition-colors">
                        <td className="px-3 sm:px-4 py-3.5 min-w-0 max-w-[140px] sm:max-w-none">
                          <div className="text-sm font-medium text-white truncate">
                            {r.referrer_name || r.referrer_email || "—"}
                          </div>
                          {r.referrer_name && r.referrer_email && (
                            <div className="text-[11px] text-white/30 truncate">{r.referrer_email}</div>
                          )}
                        </td>
                        <td className="px-3 sm:px-4 py-3.5 min-w-0 max-w-[140px] sm:max-w-none">
                          <div className="text-sm font-medium text-white truncate">
                            {r.referred_name || r.referred_email || "—"}
                          </div>
                          {r.referred_name && r.referred_email && (
                            <div className="text-[11px] text-white/30 truncate">{r.referred_email}</div>
                          )}
                        </td>
                        <td className="px-3 sm:px-4 py-3.5 whitespace-nowrap">
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium capitalize bg-white/5 text-white/40 border border-white/[0.06]">
                            {r.status}
                          </span>
                        </td>
                        <td className="px-3 sm:px-4 py-3.5 text-xs text-white/40 whitespace-nowrap">
                          {r.created_at ? new Date(r.created_at).toLocaleDateString() : "—"}
                        </td>
                        <td className="px-3 sm:px-4 py-3.5 text-right text-sm text-slate-300 whitespace-nowrap tabular-nums">
                          {formatCurrency(r.earned_from_referred)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
};
