import React, { useEffect, useState } from "react";
import { UserPlus, Users, Wallet } from "lucide-react";
import { supabase } from "../../utils/supabase/client";
import { formatCurrency } from "../../utils/currency";
import { toast } from "sonner";

const ADMIN_FUNCTION_BASE = `${
  import.meta.env.VITE_SUPABASE_URL
}/functions/v1/make-server-8061e72e`;
const ADMIN_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? "";

interface ReferralRow {
  id: string;
  referrer_email: string | null;
  referrer_name: string | null;
  referred_email: string | null;
  referred_name: string | null;
  status: string;
  created_at: string;
  earned_from_referred: number;
}

interface ReferralsData {
  totalReferrals: number;
  totalReferrers: number;
  totalEarnings: number;
  referrals: ReferralRow[];
}

export const AdminReferrals: React.FC = () => {
  const [data, setData] = useState<ReferralsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchReferrals = async () => {
      setLoading(true);
      setError(null);
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session?.access_token) {
          setError("Not authenticated");
          return;
        }
        const res = await fetch(`${ADMIN_FUNCTION_BASE}/admin/referrals`, {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            apikey: ADMIN_ANON_KEY,
          },
        });
        const result = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(result?.error ?? "Failed to load referrals");
          toast.error(result?.error ?? "Failed to load referrals");
          return;
        }
        setData({
          totalReferrals: result.totalReferrals ?? 0,
          totalReferrers: result.totalReferrers ?? 0,
          totalEarnings: Number(result.totalEarnings) || 0,
          referrals: result.referrals ?? [],
        });
      } catch (err) {
        console.error("Admin referrals fetch error:", err);
        setError("Failed to load referrals");
        toast.error("Failed to load referrals");
      } finally {
        setLoading(false);
      }
    };
    fetchReferrals();
  }, []);

  const cards = [
    {
      label: "Total Referrals",
      value: data?.totalReferrals ?? 0,
      icon: UserPlus,
      color: "text-blue-500",
      bg: "bg-blue-500/10",
    },
    {
      label: "Total Referrers",
      value: data?.totalReferrers ?? 0,
      icon: Users,
      color: "text-emerald-500",
      bg: "bg-emerald-500/10",
    },
    {
      label: "Total Earnings",
      value: formatCurrency(data?.totalEarnings ?? 0),
      icon: Wallet,
      color: "text-amber-500",
      bg: "bg-amber-500/10",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Referrals</h1>
        <p className="text-slate-400">Platform-wide referral stats and list.</p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-6 h-6 border-2 border-white/20 border-t-white rounded-full animate-spin" />
        </div>
      ) : error ? (
        <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-6 text-center text-slate-400">
          {error}
        </div>
      ) : (
        <>
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {cards.map((card, i) => {
              const Icon = card.icon;
              return (
                <div
                  key={i}
                  className="bg-white/[0.02] border border-white/[0.06] rounded-xl p-4"
                >
                  <div className="flex items-center gap-2 mb-2">
                    <div
                      className={`w-9 h-9 rounded-lg ${card.bg} flex items-center justify-center shrink-0`}
                    >
                      <Icon className={`w-[18px] h-[18px] ${card.color}`} />
                    </div>
                    <p className="text-xs text-zinc-500 font-medium">
                      {card.label}
                    </p>
                  </div>
                  <p className="text-lg font-bold truncate">{card.value}</p>
                </div>
              );
            })}
          </section>

          <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl overflow-hidden">
            <h3 className="text-base font-semibold px-5 pt-5 pb-2">
              Referral list
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="text-slate-400 text-[11px] uppercase tracking-wider border-b border-white/[0.08]">
                    <th className="px-4 py-2">Referrer</th>
                    <th className="px-4 py-2">Referred</th>
                    <th className="px-4 py-2">Status</th>
                    <th className="px-4 py-2">Date</th>
                    <th className="px-4 py-2 text-right">Earnings</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  {!data?.referrals?.length ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-8 text-center text-slate-500 italic"
                      >
                        No referrals yet.
                      </td>
                    </tr>
                  ) : (
                    data.referrals.map((r) => (
                      <tr
                        key={r.id}
                        className="hover:bg-white/[0.02] transition-colors"
                      >
                        <td className="px-4 py-3">
                          <div className="text-sm font-medium text-white">
                            {r.referrer_name || r.referrer_email || "—"}
                          </div>
                          {r.referrer_name && r.referrer_email && (
                            <div className="text-[11px] text-slate-500">
                              {r.referrer_email}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-sm font-medium text-white">
                            {r.referred_name || r.referred_email || "—"}
                          </div>
                          {r.referred_name && r.referred_email && (
                            <div className="text-[11px] text-slate-500">
                              {r.referred_email}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium capitalize bg-white/5 text-slate-400 border border-white/[0.06]">
                            {r.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-400">
                          {r.created_at
                            ? new Date(r.created_at).toLocaleDateString()
                            : "—"}
                        </td>
                        <td className="px-4 py-3 text-right text-sm text-slate-300">
                          {formatCurrency(r.earned_from_referred)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
