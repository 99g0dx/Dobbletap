import type { Campaign } from "../app-types";
import { Trophy, Sparkles, Check, Link2 } from "lucide-react";
import { motion } from "motion/react";
import { formatCurrency, Currency } from "../utils/currency";

interface ContestOfferPageProps {
  campaign: Campaign;
  postUrl: string;
  note: string;
  onPostUrlChange: (value: string) => void;
  onNoteChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  submitting: boolean;
  currency?: Currency;
  /** Current number of entries (for X/5 display) */
  entryCount?: number;
  /** Max entries per creator (default 5) */
  maxEntries?: number;
}

export function ContestOfferPage({
  campaign,
  postUrl,
  note,
  onPostUrlChange,
  onNoteChange,
  onSubmit,
  submitting,
  currency = "NGN",
  entryCount = 0,
  maxEntries = 5,
}: ContestOfferPageProps) {
  const requiredPlatform = (
    campaign.contestRules?.platform ?? campaign.platform ?? "tiktok"
  ).toLowerCase();
  const placeholderByPlatform: Record<string, string> = {
    tiktok: "https://tiktok.com/@username/video/...",
    instagram: "https://instagram.com/reel/...",
    youtube: "https://youtube.com/watch?v=...",
  };
  const postUrlPlaceholder =
    placeholderByPlatform[requiredPlatform] ??
    placeholderByPlatform.tiktok;
  const platformDisplayName =
    requiredPlatform === "instagram"
      ? "Instagram"
      : requiredPlatform === "youtube"
        ? "YouTube"
        : "TikTok";

  const prizePool = campaign.prizePoolTotal ?? 0;
  const endDate = campaign.contestEndAt
    ? new Date(campaign.contestEndAt).toLocaleDateString(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : null;
  const tiers = campaign.contestRules?.tiers ?? [];
  const audienceLabel =
    campaign.contestAudience === "fans_only"
      ? `${campaign.brand} community only`
      : "Everyone";
  const howItWorks = [
    "Submit your post URL by the contest end date.",
    "The brand reviews all entries and selects which are in the running.",
    "Final ranks (and prizes) are assigned by the brand and paid out after the contest ends.",
    "Ranking may be based on engagement, creativity, brand fit, or other criteria.",
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="min-h-screen flex flex-col"
    >
      {/* Hero Section */}
      <div className="relative overflow-hidden bg-gradient-to-b from-white/[0.06] to-transparent border-b border-white/[0.08]">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.1 }}
            className="flex items-center justify-center gap-2 mb-6"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#0D0D0D] border border-white/[0.08] rounded-full">
              <Trophy className="w-3 h-3 text-amber-400" />
              <span className="text-xs text-slate-300 font-medium">Contest</span>
            </div>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-4xl sm:text-5xl font-bold text-center text-white mb-4 tracking-tight"
          >
            {campaign.title}
          </motion.h1>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="text-center text-sm text-slate-400 mb-8"
          >
            From{" "}
            <span className="text-white font-medium">{campaign.brand}</span> via{" "}
            <span className="text-[#0ea5e9]">Dobble Tap</span>
          </motion.div>

          {/* Prize Pool Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.4 }}
            className="relative mb-6"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-pink-500/10 rounded-2xl blur-xl" />
            <div className="relative bg-[#0D0D0D] border border-white/[0.08] rounded-2xl p-8 sm:p-12">
              <div className="text-center">
                <div className="text-xs text-slate-500 uppercase tracking-widest mb-3">
                  Prize Pool
                </div>
                <div className="text-7xl sm:text-8xl font-bold text-white mb-2 tracking-tight">
                  {formatCurrency(prizePool, currency)}
                </div>
                <div className="text-sm text-slate-400">
                  Open to: {audienceLabel}
                </div>
              </div>
            </div>
          </motion.div>

          {endDate && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.5 }}
              className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-4 mb-8"
            >
              <div className="flex items-center justify-center gap-3">
                <div className="text-xs text-slate-500">Contest ends</div>
                <div className="text-sm font-semibold text-white">{endDate}</div>
              </div>
            </motion.div>
          )}
        </div>
      </div>

      {/* Content Section */}
      <div className="flex-1 max-w-2xl mx-auto w-full px-4 sm:px-6 py-8 sm:py-12">
        {tiers.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 }}
            className="mb-8"
          >
            <div className="flex items-center gap-2 mb-4">
              <div className="w-1 h-4 bg-amber-400 rounded-full" />
              <h2 className="text-sm font-semibold text-white uppercase tracking-widest">
                Prize breakdown
              </h2>
            </div>
            <div className="space-y-2">
              {tiers.map((tier, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.7 + index * 0.05 }}
                  className="flex justify-between items-center bg-[#0D0D0D] border border-white/[0.08] rounded-xl px-4 py-3 hover:border-white/[0.12] transition-all"
                >
                  <span className="text-sm text-slate-400">
                    {tier.rankStart === tier.rankEnd
                      ? `Rank #${tier.rankStart}`
                      : `Rank #${tier.rankStart}–#${tier.rankEnd}`}
                  </span>
                  <span className="text-sm font-semibold text-white">
                    {formatCurrency(tier.amountNgn, currency)}
                  </span>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}

        {campaign.deliverable?.trim() && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.65 }}
            className="mb-8"
          >
            <div className="flex items-center gap-2 mb-4">
              <div className="w-1 h-4 bg-[#0ea5e9] rounded-full" />
              <h2 className="text-sm font-semibold text-white uppercase tracking-widest">
                Campaign brief
              </h2>
            </div>
            <div className="bg-[#0D0D0D] border border-white/[0.08] rounded-xl p-5">
              <div className="text-sm text-slate-300 whitespace-pre-wrap leading-relaxed">
                {campaign.deliverable.trim()}
              </div>
            </div>
          </motion.div>
        )}

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8 }}
          className="mb-8 rounded-xl bg-[#0ea5e9]/5 border border-[#0ea5e9]/20 p-5"
        >
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-4 h-4 text-[#0ea5e9]" />
            <h2 className="text-sm font-semibold text-white">How it works</h2>
          </div>
          <ul className="text-sm text-slate-400 space-y-2 list-disc list-inside">
            {howItWorks.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
          {campaign.contestRules?.selection_criteria?.trim() && (
            <div className="mt-4 pt-4 border-t border-white/[0.06]">
              <p className="text-xs text-slate-500 font-medium mb-1">Brief</p>
              <p className="text-sm text-white">
                {campaign.contestRules.selection_criteria.trim()}
              </p>
            </div>
          )}
          {campaign.contestRules?.must_use_sound && (
            <p className="text-sm text-slate-300 mt-3">Must use official sound.</p>
          )}
        </motion.div>

        {/* Submit Entry Form */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1 }}
          className="mb-8"
        >
          <div className="flex items-center gap-2 mb-4">
            <div className="w-1 h-4 bg-emerald-500 rounded-full" />
            <h2 className="text-sm font-semibold text-white uppercase tracking-widest">
              Submit your entry
            </h2>
          </div>

          <div className="mb-8 text-center">
            <div className="w-16 h-16 bg-emerald-500/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Link2 className="w-8 h-8 text-emerald-400" />
            </div>
            <h3 className="text-2xl font-bold text-white mb-2">
              Submit Your Post
            </h3>
            <p className="text-sm text-slate-400">
              Paste the link to your published post below
            </p>
            {maxEntries > 0 && (
              <p className="text-sm text-slate-500 mt-1">
                Entries: {entryCount}/{maxEntries}
              </p>
            )}
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            <div className="bg-[#0D0D0D]/50 border border-white/[0.06] rounded-xl p-6">
              <label className="block text-sm font-medium text-white mb-3">
                Post URL
              </label>
              <input
                type="url"
                value={postUrl}
                onChange={(e) => onPostUrlChange(e.target.value)}
                placeholder={postUrlPlaceholder}
                required
                className="w-full px-4 py-3 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white placeholder:text-slate-500 focus:border-[#0ea5e9] focus:outline-none transition-colors"
              />
              <p className="mt-2 text-xs text-slate-500">
                This contest requires a {platformDisplayName} post
              </p>
            </div>

            <div className="bg-[#0D0D0D]/50 border border-white/[0.06] rounded-xl p-4">
              <label className="block text-sm font-medium text-slate-400 mb-2">
                Note (optional)
              </label>
              <textarea
                value={note}
                onChange={(e) => onNoteChange(e.target.value)}
                placeholder="Any note for the campaign manager"
                rows={2}
                className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white placeholder:text-slate-500 focus:border-[#0ea5e9] focus:outline-none transition-colors resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 px-6 text-sm font-medium rounded-lg transition-all duration-200 disabled:opacity-50 disabled:pointer-events-none bg-primary text-black hover:bg-primary/90 shadow-sm focus-visible:ring-[3px] focus-visible:ring-[#0ea5e9]/50 focus-visible:outline-none flex items-center justify-center gap-2"
            >
              {submitting ? (
                "Submitting…"
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  Submit entry
                </>
              )}
            </button>
          </form>
        </motion.div>
      </div>
    </motion.div>
  );
}
