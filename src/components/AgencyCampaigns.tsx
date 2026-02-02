import { Briefcase, FlaskConical, Plus, Send, Trophy, Wallet } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useState } from "react";
import { formatCurrency, Currency } from "../utils/currency";
import type { CampaignType } from "../App";
import { CreateCampaignModal, CreateCampaignForm } from "./CreateCampaignModal";
import { SendOfferModal, AgencyCampaignOption } from "./SendOfferModal";
import { ContestEntriesManager } from "./ContestEntriesManager";
import { X } from "lucide-react";

interface AgencyCampaignsProps {
  campaigns: AgencyCampaignOption[];
  onCreateCampaign: (data: CreateCampaignForm) => void | Promise<void>;
  onSendOffer: (params: {
    campaignId: string;
    creatorEmail: string;
    rate: number;
    deadline: string | null;
  }) => Promise<{ ok: boolean; error?: string }>;
  onSeedDemo: () => Promise<{ ok: boolean; error?: string }>;
  onRefresh: () => void;
  /** Balance for brand/agency wallet (send-offer gating) */
  brandWalletBalance?: number | null;
  /** Initiate fund: returns Paystack auth URL or null */
  onFundWallet?: (amount: number) => Promise<string | null>;
  currency?: Currency;
  defaultBrandName?: string;
  /** When set, only these campaign types are shown (e.g. brand: sm_panel, contest only) */
  allowedCampaignTypes?: CampaignType[];
  /** When true, show "Who can participate?" for contest (public vs fans only) */
  showContestAudience?: boolean;
}

const platformColors: Record<string, string> = {
  tiktok: "bg-pink-500/10 text-pink-400 border-pink-500/20",
  instagram: "bg-purple-500/10 text-purple-400 border-purple-500/20",
  youtube: "bg-red-500/10 text-red-400 border-red-500/20",
};

export function AgencyCampaigns({
  campaigns,
  onCreateCampaign,
  onSendOffer,
  onSeedDemo,
  onRefresh,
  brandWalletBalance = null,
  onFundWallet,
  currency = "NGN",
  defaultBrandName,
  allowedCampaignTypes,
  showContestAudience = false,
}: AgencyCampaignsProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [showSendOffer, setShowSendOffer] = useState(false);
  const [sendOfferCampaignId, setSendOfferCampaignId] = useState<string | null>(
    null,
  );
  const [showFundModal, setShowFundModal] = useState(false);
  const [fundAmount, setFundAmount] = useState("");
  const [fundError, setFundError] = useState("");
  const [funding, setFunding] = useState(false);
  const [contestManage, setContestManage] = useState<{
    campaignId: string;
    title: string;
    contestEndAt: string | null;
  } | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [seedError, setSeedError] = useState("");

  const handleCreate = async (data: CreateCampaignForm) => {
    await onCreateCampaign(data);
    onRefresh();
  };

  const openSendOffer = (campaignId: string) => {
    setSendOfferCampaignId(campaignId);
    setShowSendOffer(true);
  };

  const closeSendOffer = () => {
    setShowSendOffer(false);
    setSendOfferCampaignId(null);
    onRefresh();
  };

  const handleSeedDemo = async () => {
    setSeedError("");
    setSeeding(true);
    try {
      const res = await onSeedDemo();
      if (!res.ok) setSeedError(res.error ?? "Failed to load demo campaigns");
    } finally {
      setSeeding(false);
    }
  };

  const handleFundSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFundError("");
    const amount = Number(fundAmount);
    if (!Number.isFinite(amount) || amount < 100) {
      setFundError("Enter at least 100 NGN");
      return;
    }
    if (!onFundWallet) return;
    setFunding(true);
    try {
      const url = await onFundWallet(amount);
      if (url) window.location.href = url;
      else setFundError("Failed to start payment");
    } catch {
      setFundError("Failed to start payment");
    } finally {
      setFunding(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">My Campaigns</h1>
          <p className="text-sm text-slate-400">
            Create campaigns and send offers to creators
          </p>
        </div>
        <div className="flex items-center gap-3">
          {typeof brandWalletBalance === "number" && (
            <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08]">
              <Wallet className="w-5 h-5 text-slate-400" />
              <span className="text-sm text-slate-400">Balance</span>
              <span className="font-semibold text-white">
                {formatCurrency(brandWalletBalance, currency)}
              </span>
            </div>
          )}
          {onFundWallet && (
            <button
              type="button"
              onClick={() => {
                setFundAmount("");
                setFundError("");
                setShowFundModal(true);
              }}
              className="px-4 py-2 rounded-lg bg-[#0ea5e9] text-white text-sm font-medium hover:bg-[#0ea5e9]/90 transition-colors inline-flex items-center gap-2"
            >
              <Wallet className="w-4 h-4" />
              Fund wallet
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="px-4 py-2 bg-white text-black rounded-lg text-sm font-semibold hover:bg-white/90 transition-colors flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Create Campaign
          </button>
        </div>
      </div>

      {campaigns.length === 0 ? (
        <div className="py-20 text-center">
          <div className="w-12 h-12 rounded-xl bg-white/[0.03] flex items-center justify-center mx-auto mb-4">
            <Briefcase className="w-6 h-6 text-slate-600" />
          </div>
          <h3 className="text-base font-medium text-white mb-1">
            No campaigns yet
          </h3>
          <p className="text-sm text-slate-500 mb-6">
            Create a campaign, then send offers to creators. Or load demo
            campaigns to test.
          </p>
          {seedError && (
            <div className="mb-4 px-4 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm max-w-md mx-auto">
              {seedError}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleSeedDemo}
              disabled={seeding}
              className="px-4 py-2 bg-[#0ea5e9] text-white rounded-lg text-sm font-semibold hover:bg-[#0ea5e9]/90 transition-colors inline-flex items-center gap-2 disabled:opacity-50"
            >
              <FlaskConical className="w-4 h-4" />
              {seeding ? "Loading…" : "Load demo campaigns"}
            </button>
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="px-4 py-2 bg-white text-black rounded-lg text-sm font-semibold hover:bg-white/90 transition-colors inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Create Campaign
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {campaigns.map((c, i) => (
            <motion.div
              key={c.campaign_id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03 }}
              className="bg-[#0D0D0D]/50 border border-white/[0.06] hover:border-white/[0.12] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center gap-4"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className="font-semibold text-white">{c.brand}</span>
                  {c.campaign_type === "contest" && (
                    <span className="px-2 py-0.5 rounded-md text-xs font-medium border bg-amber-500/10 text-amber-400 border-amber-500/20">
                      Contest
                    </span>
                  )}
                  <span
                    className={`px-2 py-0.5 rounded-md text-xs font-medium border ${platformColors[c.platform] ?? "bg-slate-500/10 text-slate-400 border-slate-500/20"}`}
                  >
                    {c.platform}
                  </span>
                </div>
                <h3 className="text-white mb-1">{c.title}</h3>
                <p className="text-sm text-slate-400">
                  {c.campaign_type === "contest"
                    ? "Prize pool · Open entries"
                    : formatCurrency(c.compensation, currency)}
                </p>
              </div>
              <div className="flex gap-2 shrink-0">
                {c.campaign_type === "contest" ? (
                  <button
                    type="button"
                    onClick={() =>
                      setContestManage({
                        campaignId: c.campaign_id,
                        title: c.title,
                        contestEndAt: c.contest_end_at ?? null,
                      })
                    }
                    className="px-4 py-2 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/30 text-sm font-medium hover:bg-amber-500/30 transition-colors inline-flex items-center gap-2"
                  >
                    <Trophy className="w-4 h-4" />
                    Manage entries
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => openSendOffer(c.campaign_id)}
                    className="px-4 py-2 rounded-lg bg-[#0ea5e9] text-white text-sm font-medium hover:bg-[#0ea5e9]/90 transition-colors inline-flex items-center gap-2"
                  >
                    <Send className="w-4 h-4" />
                    Send Offer
                  </button>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      )}

      <CreateCampaignModal
        isOpen={showCreate}
        onClose={() => setShowCreate(false)}
        onCreate={handleCreate}
        currency={currency}
        defaultBrandName={defaultBrandName}
        allowedCampaignTypes={allowedCampaignTypes}
        showContestAudience={showContestAudience}
      />
      <SendOfferModal
        isOpen={showSendOffer}
        onClose={closeSendOffer}
        campaigns={campaigns}
        preselectedCampaignId={sendOfferCampaignId}
        onSend={onSendOffer}
        onInsufficientBalance={onFundWallet ? () => { setShowSendOffer(false); setShowFundModal(true); } : undefined}
      />
      <AnimatePresence>
        {showFundModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 px-4"
            onClick={() => !funding && setShowFundModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#0D0D0D] border border-white/[0.12] rounded-2xl max-w-sm w-full p-6"
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-white">Fund wallet</h2>
                <button
                  type="button"
                  onClick={() => !funding && setShowFundModal(false)}
                  className="p-2 text-slate-400 hover:text-white rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="text-sm text-slate-400 mb-4">
                Add balance to send offers to creators. Minimum 100 NGN.
              </p>
              <form onSubmit={handleFundSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">Amount (NGN)</label>
                  <input
                    type="number"
                    min={100}
                    step={100}
                    value={fundAmount}
                    onChange={(e) => setFundAmount(e.target.value)}
                    className="w-full px-4 py-2 rounded-lg bg-white/[0.06] border border-white/[0.1] text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0ea5e9]/50"
                    placeholder="e.g. 50000"
                    disabled={funding}
                  />
                </div>
                {fundError && <p className="text-sm text-red-400">{fundError}</p>}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => !funding && setShowFundModal(false)}
                    className="flex-1 px-4 py-2 rounded-lg border border-white/[0.2] text-slate-300 hover:bg-white/[0.04] transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={funding}
                    className="flex-1 px-4 py-2 rounded-lg bg-[#0ea5e9] text-white font-medium hover:bg-[#0ea5e9]/90 disabled:opacity-50 transition-colors"
                  >
                    {funding ? "Redirecting…" : "Continue to Paystack"}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {contestManage && (
        <ContestEntriesManager
          campaignId={contestManage.campaignId}
          campaignTitle={contestManage.title}
          contestEndAt={contestManage.contestEndAt}
          onClose={() => setContestManage(null)}
          onRefresh={onRefresh}
          currency={currency}
        />
      )}
    </div>
  );
}
