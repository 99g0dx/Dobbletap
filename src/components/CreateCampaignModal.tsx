import { X, Plus, Trash2, Calculator } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useState, useMemo, useEffect } from "react";
import { Currency } from "../utils/currency";
import { calculateContestPricing, formatContestNgn } from "../utils/contest-pricing";
import type { CampaignType } from "../App";
import type { ContestRuleTier } from "../App";

export interface CreateCampaignForm {
  brand: string;
  brandLogoUrl?: string;
  title: string;
  platform: "tiktok" | "instagram" | "youtube";
  deliverable: string;
  compensation: number;
  timeline: string;
  campaignType: CampaignType;
  smPanelActivityType?: string;
  prizePoolTotal?: number;
  contestPlatformFeePercent?: number;
  contestEndAt?: string;
  contestRules?: {
    platform?: string;
    duration_days?: number;
    must_use_sound?: boolean;
    hashtags_optional?: boolean;
    suggested_hashtags?: string[];
    selection_criteria?: string;
    tiers?: ContestRuleTier[];
  };
  /** For contest: public = anyone; fans_only = brand community only (brands only) */
  contestAudience?: "public" | "fans_only";
}

const SM_PANEL_ACTIVITY_OPTIONS: { value: string; label: string }[] = [
  { value: "like", label: "Like" },
  { value: "comment", label: "Comment" },
  { value: "share", label: "Share" },
  { value: "repost", label: "Repost" },
  { value: "instagram_reel", label: "Instagram Reel" },
  { value: "tiktok_video", label: "TikTok Video" },
  { value: "instagram_story", label: "Instagram Story" },
  { value: "tiktok_story", label: "TikTok Story" },
];

function ContestCalculatorBlock({
  prizePoolNgn,
  platformFeePercent,
}: {
  prizePoolNgn: number;
  platformFeePercent: number;
}) {
  const result = useMemo(
    () => calculateContestPricing({ prizePoolNgn, platformFeePercent }),
    [prizePoolNgn, platformFeePercent]
  );
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 space-y-3">
      <div className="flex items-center gap-2 text-sm font-medium text-slate-300">
        <Calculator className="w-4 h-4 text-[#0ea5e9]" />
        Contest breakdown (NGN)
      </div>
      <div className="grid grid-cols-2 gap-2 text-sm">
        <div className="text-slate-500">Prize pool</div>
        <div className="text-white font-medium">{formatContestNgn(result.prizePoolNgn)}</div>
        <div className="text-slate-500">Platform fee ({result.platformFeePercent}%)</div>
        <div className="text-white font-medium">{formatContestNgn(result.platformFeeNgn)}</div>
        <div className="text-slate-500">For creators</div>
        <div className="text-[#0ea5e9] font-medium">{formatContestNgn(result.forCreatorsNgn)}</div>
      </div>
      <div className="text-xs text-slate-500">Suggested tiers (example)</div>
      <div className="space-y-1 text-sm">
        {result.suggestedTiers.map((t) => (
          <div key={`${t.rankStart}-${t.rankEnd}`} className="flex justify-between text-slate-300">
            <span>{t.label}</span>
            <span>{formatContestNgn(t.amountNgn)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

interface CreateCampaignModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (data: CreateCampaignForm) => void | Promise<void>;
  currency?: Currency;
  defaultBrandName?: string;
  /** When set, only these campaign types are shown (e.g. brand: sm_panel, contest only) */
  allowedCampaignTypes?: CampaignType[];
  /** When true, show "Who can participate?" for contest (public vs fans only) */
  showContestAudience?: boolean;
}

export function CreateCampaignModal({
  isOpen,
  onClose,
  onCreate,
  currency = "NGN",
  defaultBrandName,
  allowedCampaignTypes,
  showContestAudience = false,
}: CreateCampaignModalProps) {
  const [campaignType, setCampaignType] = useState<CampaignType>("request");
  const [brand, setBrand] = useState("");
  const [brandLogoUrl, setBrandLogoUrl] = useState("");
  const [title, setTitle] = useState("");
  const [platform, setPlatform] = useState<"tiktok" | "instagram" | "youtube">(
    "tiktok",
  );
  const [deliverable, setDeliverable] = useState("");
  const [compensation, setCompensation] = useState("");
  const [timeline, setTimeline] = useState("");
  const [smPanelActivityType, setSmPanelActivityType] = useState("");
  const [prizePoolTotal, setPrizePoolTotal] = useState("");
  const [contestPlatformFeePercent, setContestPlatformFeePercent] = useState("20");
  const [contestEndAt, setContestEndAt] = useState("");
  const [contestDurationDays, setContestDurationDays] = useState("");
  const [mustUseSound, setMustUseSound] = useState(false);
  const [hashtagsOptional, setHashtagsOptional] = useState(true);
  const [suggestedHashtags, setSuggestedHashtags] = useState("");
  const [selectionCriteria, setSelectionCriteria] = useState("");
  const [contestAudience, setContestAudience] = useState<"public" | "fans_only">("public");
  const [tiers, setTiers] = useState<ContestRuleTier[]>([
    { rankStart: 1, rankEnd: 1, amountNgn: 300000 },
    { rankStart: 2, rankEnd: 2, amountNgn: 225000 },
    { rankStart: 3, rankEnd: 3, amountNgn: 180000 },
  ]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isOpen && defaultBrandName) {
      setBrand(defaultBrandName);
    }
    if (isOpen && allowedCampaignTypes?.length && !allowedCampaignTypes.includes(campaignType)) {
      setCampaignType(allowedCampaignTypes[0]);
    }
  }, [isOpen, defaultBrandName]);

  const addTier = () => {
    const maxEnd = tiers.length ? Math.max(...tiers.map((t) => t.rankEnd)) : 0;
    setTiers([
      ...tiers,
      { rankStart: maxEnd + 1, rankEnd: maxEnd + 1, amountNgn: 60000 },
    ]);
  };

  const removeTier = (index: number) => {
    setTiers(tiers.filter((_, i) => i !== index));
  };

  const updateTier = (index: number, field: keyof ContestRuleTier, value: number) => {
    const next = [...tiers];
    (next[index] as Record<string, number>)[field] = value;
    setTiers(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!brand.trim()) {
      setError("Brand is required");
      return;
    }
    if (!title.trim()) {
      setError("Title is required");
      return;
    }

    if (campaignType === "request") {
      const comp = parseFloat(compensation);
      if (!deliverable.trim()) {
        setError("Deliverable is required");
        return;
      }
      if (isNaN(comp) || comp < 0) {
        setError("Compensation must be a positive number (NGN)");
        return;
      }
    }

    if (campaignType === "sm_panel") {
      if (!deliverable.trim()) {
        setError("Task description is required");
        return;
      }
      if (!smPanelActivityType) {
        setError("Activity type is required");
        return;
      }
    }

    if (campaignType === "contest") {
      const pool = parseFloat(prizePoolTotal);
      if (isNaN(pool) || pool <= 0) {
        setError("Prize pool (NGN) is required and must be positive");
        return;
      }
      if (!contestEndAt.trim()) {
        setError("Contest end date is required");
        return;
      }
      const fee = parseFloat(contestPlatformFeePercent);
      if (isNaN(fee) || fee < 0 || fee > 100) {
        setError("Platform fee must be between 0 and 100");
        return;
      }
      const forCreators = pool * (1 - fee / 100);
      const tiersSum = tiers.reduce((s, t) => s + (t.amountNgn || 0) * (t.rankEnd - t.rankStart + 1), 0);
      if (tiersSum > forCreators + 1) {
        setError(`Tier total (₦${tiersSum.toLocaleString()}) cannot exceed amount for creators (₦${Math.round(forCreators).toLocaleString()})`);
        return;
      }
    }

    setSaving(true);
    try {
      const payload: CreateCampaignForm = {
        brand: brand.trim(),
        brandLogoUrl: brandLogoUrl.trim() || undefined,
        title: title.trim(),
        platform,
        deliverable: deliverable.trim() || (campaignType === "contest" ? "Contest entries" : ""),
        compensation: campaignType === "request" ? parseFloat(compensation) : 0,
        timeline: timeline.trim() || "TBD",
        campaignType,
      };

      if (campaignType === "sm_panel") {
        payload.smPanelActivityType = smPanelActivityType;
      }

      if (campaignType === "contest") {
        payload.prizePoolTotal = parseFloat(prizePoolTotal);
        payload.contestPlatformFeePercent = parseFloat(contestPlatformFeePercent) || 20;
        payload.contestEndAt = new Date(contestEndAt).toISOString();
        payload.contestAudience = showContestAudience ? contestAudience : "public";
        payload.contestRules = {
          platform,
          duration_days: contestDurationDays ? parseInt(contestDurationDays, 10) : undefined,
          must_use_sound: mustUseSound,
          hashtags_optional: hashtagsOptional,
          suggested_hashtags: suggestedHashtags
            ? suggestedHashtags.split(/[\s,]+/).filter(Boolean)
            : undefined,
          selection_criteria: selectionCriteria.trim() || undefined,
          tiers: tiers.length ? tiers : undefined,
        };
      }

      await onCreate(payload);
      setBrand("");
      setBrandLogoUrl("");
      setTitle("");
      setDeliverable("");
      setCompensation("");
      setTimeline("");
      setSmPanelActivityType("");
      setPrizePoolTotal("");
      setContestEndAt("");
      setSuggestedHashtags("");
      setSelectionCriteria("");
      setTiers([
        { rankStart: 1, rankEnd: 1, amountNgn: 300000 },
        { rankStart: 2, rankEnd: 2, amountNgn: 225000 },
        { rankStart: 3, rankEnd: 3, amountNgn: 180000 },
      ]);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create campaign",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 px-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-[#0D0D0D] border border-white/[0.12] rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between p-6 border-b border-white/[0.06]">
              <h2 className="text-lg font-semibold text-white">
                Create Campaign
              </h2>
              <button
                type="button"
                onClick={onClose}
                className="p-2 text-slate-400 hover:text-white transition-colors rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {error && (
                <div className="px-4 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">
                  Campaign type *
                </label>
                <select
                  value={campaignType}
                  onChange={(e) =>
                    setCampaignType(e.target.value as CampaignType)
                  }
                  className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white focus:border-[#0ea5e9] focus:outline-none"
                >
                  {(!allowedCampaignTypes || allowedCampaignTypes.includes("request")) && (
                    <option value="request">Request (invite-only, fixed rate)</option>
                  )}
                  {(!allowedCampaignTypes || allowedCampaignTypes.includes("sm_panel")) && (
                    <option value="sm_panel">SM Panel (microtasks)</option>
                  )}
                  {(!allowedCampaignTypes || allowedCampaignTypes.includes("contest")) && (
                    <option value="contest">Contest (open, prize pool)</option>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">
                  Brand *
                </label>
                <input
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="e.g. Nike"
                  className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white placeholder-slate-500 focus:border-[#0ea5e9] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">
                  Brand logo URL
                </label>
                <input
                  type="url"
                  value={brandLogoUrl}
                  onChange={(e) => setBrandLogoUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white placeholder-slate-500 focus:border-[#0ea5e9] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">
                  Campaign title *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Summer Product Launch"
                  className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white placeholder-slate-500 focus:border-[#0ea5e9] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">
                  Platform
                </label>
                <select
                  value={platform}
                  onChange={(e) =>
                    setPlatform(
                      e.target.value as "tiktok" | "instagram" | "youtube",
                    )
                  }
                  className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white focus:border-[#0ea5e9] focus:outline-none"
                >
                  <option value="tiktok">TikTok</option>
                  <option value="instagram">Instagram</option>
                  <option value="youtube">YouTube</option>
                </select>
              </div>

              {campaignType === "request" && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">
                      Deliverable *
                    </label>
                    <textarea
                      value={deliverable}
                      onChange={(e) => setDeliverable(e.target.value)}
                      placeholder="e.g. 60s video, 3 Reels..."
                      rows={3}
                      className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white placeholder-slate-500 focus:border-[#0ea5e9] focus:outline-none resize-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">
                      Compensation (₦ / {currency}) *
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={compensation}
                      onChange={(e) => setCompensation(e.target.value)}
                      placeholder="0"
                      className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white placeholder-slate-500 focus:border-[#0ea5e9] focus:outline-none"
                    />
                  </div>
                </>
              )}

              {campaignType === "sm_panel" && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">
                      Activity type *
                    </label>
                    <select
                      value={smPanelActivityType}
                      onChange={(e) => setSmPanelActivityType(e.target.value)}
                      className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white focus:border-[#0ea5e9] focus:outline-none"
                    >
                      <option value="">Select...</option>
                      {SM_PANEL_ACTIVITY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">
                      Task description *
                    </label>
                    <textarea
                      value={deliverable}
                      onChange={(e) => setDeliverable(e.target.value)}
                      placeholder="e.g. Like and comment on the pinned post..."
                      rows={3}
                      className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white placeholder-slate-500 focus:border-[#0ea5e9] focus:outline-none resize-none"
                    />
                  </div>
                </>
              )}

              {campaignType === "contest" && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">
                      Prize pool (₦) *
                    </label>
                    <input
                      type="number"
                      min={1}
                      step={1000}
                      value={prizePoolTotal}
                      onChange={(e) => setPrizePoolTotal(e.target.value)}
                      placeholder="e.g. 1500000"
                      className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white placeholder-slate-500 focus:border-[#0ea5e9] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">
                      Platform fee (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      value={contestPlatformFeePercent}
                      onChange={(e) => setContestPlatformFeePercent(e.target.value)}
                      className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white placeholder-slate-500 focus:border-[#0ea5e9] focus:outline-none"
                    />
                  </div>
                  {prizePoolTotal && parseFloat(prizePoolTotal) > 0 && (
                    <ContestCalculatorBlock
                      prizePoolNgn={parseFloat(prizePoolTotal)}
                      platformFeePercent={parseFloat(contestPlatformFeePercent) || 20}
                    />
                  )}
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">
                      Contest end date *
                    </label>
                    <input
                      type="datetime-local"
                      value={contestEndAt}
                      onChange={(e) => setContestEndAt(e.target.value)}
                      className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white focus:border-[#0ea5e9] focus:outline-none"
                    />
                  </div>
                  {showContestAudience && (
                    <div>
                      <label className="block text-sm font-medium text-slate-300 mb-1">
                        Who can participate?
                      </label>
                      <select
                        value={contestAudience}
                        onChange={(e) => setContestAudience(e.target.value as "public" | "fans_only")}
                        className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white focus:border-[#0ea5e9] focus:outline-none"
                      >
                        <option value="public">Everyone (public)</option>
                        <option value="fans_only">Only my community (fans only)</option>
                      </select>
                    </div>
                  )}
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">
                      Duration (days, optional)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={contestDurationDays}
                      onChange={(e) => setContestDurationDays(e.target.value)}
                      placeholder="e.g. 14"
                      className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white placeholder-slate-500 focus:border-[#0ea5e9] focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="mustUseSound"
                      checked={mustUseSound}
                      onChange={(e) => setMustUseSound(e.target.checked)}
                      className="rounded border-white/20"
                    />
                    <label htmlFor="mustUseSound" className="text-sm text-slate-300">
                      Must use official sound
                    </label>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="hashtagsOptional"
                      checked={hashtagsOptional}
                      onChange={(e) => setHashtagsOptional(e.target.checked)}
                      className="rounded border-white/20"
                    />
                    <label htmlFor="hashtagsOptional" className="text-sm text-slate-300">
                      Hashtags optional
                    </label>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">
                      Suggested hashtags (optional)
                    </label>
                    <input
                      type="text"
                      value={suggestedHashtags}
                      onChange={(e) => setSuggestedHashtags(e.target.value)}
                      placeholder="#NewSongChallenge #BrandName"
                      className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white placeholder-slate-500 focus:border-[#0ea5e9] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">
                      How ranking works (optional, shown to creators)
                    </label>
                    <textarea
                      value={selectionCriteria}
                      onChange={(e) => setSelectionCriteria(e.target.value)}
                      placeholder="e.g. Winners ranked by total likes. Ties broken by comments."
                      rows={2}
                      className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white placeholder-slate-500 focus:border-[#0ea5e9] focus:outline-none resize-none"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-sm font-medium text-slate-300">
                        Prize tiers (₦)
                      </label>
                      <button
                        type="button"
                        onClick={addTier}
                        className="flex items-center gap-1 text-xs text-[#0ea5e9] hover:underline"
                      >
                        <Plus className="w-3 h-3" /> Add tier
                      </button>
                    </div>
                    <div className="space-y-2">
                      {tiers.map((tier, i) => (
                        <div
                          key={i}
                          className="flex gap-2 items-center flex-wrap"
                        >
                          <input
                            type="number"
                            min={1}
                            value={tier.rankStart}
                            onChange={(e) =>
                              updateTier(i, "rankStart", parseInt(e.target.value, 10) || 1)
                            }
                            className="w-16 px-2 py-1.5 bg-white/[0.03] border border-white/[0.06] rounded text-white text-sm"
                          />
                          <span className="text-slate-500">–</span>
                          <input
                            type="number"
                            min={1}
                            value={tier.rankEnd}
                            onChange={(e) =>
                              updateTier(i, "rankEnd", parseInt(e.target.value, 10) || 1)
                            }
                            className="w-16 px-2 py-1.5 bg-white/[0.03] border border-white/[0.06] rounded text-white text-sm"
                          />
                          <input
                            type="number"
                            min={0}
                            step={1000}
                            value={tier.amountNgn}
                            onChange={(e) =>
                              updateTier(i, "amountNgn", parseFloat(e.target.value) || 0)
                            }
                            className="flex-1 min-w-[100px] px-2 py-1.5 bg-white/[0.03] border border-white/[0.06] rounded text-white text-sm"
                            placeholder="₦"
                          />
                          <button
                            type="button"
                            onClick={() => removeTier(i)}
                            className="p-1.5 text-slate-400 hover:text-red-400"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">
                  Timeline
                </label>
                <input
                  type="text"
                  value={timeline}
                  onChange={(e) => setTimeline(e.target.value)}
                  placeholder="e.g. 2 weeks, TBD"
                  className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white placeholder-slate-500 focus:border-[#0ea5e9] focus:outline-none"
                />
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-2.5 px-4 rounded-lg border border-white/[0.06] text-slate-300 hover:bg-white/[0.04] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 px-4 rounded-lg bg-white text-black font-medium hover:bg-white/90 transition-colors disabled:opacity-50"
                >
                  {saving ? "Creating…" : "Create Campaign"}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
