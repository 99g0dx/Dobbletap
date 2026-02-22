import { useState, useEffect } from "react";
import { motion } from "motion/react";
import { MapPin, Target } from "lucide-react";
import { NICHES, AUDIENCE_REGIONS, GENDERS } from "./constants";
import type { CreatorProfileRow } from "./types";

const baseInput =
  "w-full px-3 py-2 bg-white/[0.03] border border-white/[0.06] rounded-lg text-sm text-white disabled:text-slate-400 focus:border-[#0ea5e9] focus:outline-none transition-colors placeholder:text-slate-500";
const baseLabel = "block text-xs text-slate-500 mb-2";

interface DetailsTabProps {
  initialProfile: CreatorProfileRow | null;
  accountDisplayName?: string;
  onSave?: ((data: {
    display_name: string;
    location: string;
    niches: string[];
    audience_region: string;
    gender: string;
  }) => void | Promise<void>) | null;
}

export function DetailsTab({
  initialProfile,
  accountDisplayName = "",
  onSave,
}: DetailsTabProps) {
  const [displayName, setDisplayName] = useState(
    initialProfile?.display_name ?? accountDisplayName ?? ""
  );
  const [location, setLocation] = useState(initialProfile?.location ?? "");
  const [niches, setNiches] = useState<string[]>(initialProfile?.niches ?? []);
  const [customNiche, setCustomNiche] = useState("");
  const [audienceRegion, setAudienceRegion] = useState(
    initialProfile?.audience_region ?? "Nigeria"
  );
  const [gender, setGender] = useState(initialProfile?.gender ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setDisplayName(initialProfile?.display_name ?? accountDisplayName ?? "");
    setLocation(initialProfile?.location ?? "");
    setNiches(initialProfile?.niches ?? []);
    setAudienceRegion(initialProfile?.audience_region ?? "Nigeria");
    setGender(initialProfile?.gender ?? "");
  }, [
    initialProfile?.id,
    initialProfile?.updated_at,
    initialProfile?.display_name,
    initialProfile?.location,
    initialProfile?.niches,
    initialProfile?.audience_region,
    initialProfile?.gender,
    accountDisplayName,
  ]);

  const valid =
    displayName.trim().length > 0 &&
    location.trim().length > 0 &&
    niches.length >= 1;

  const addNiche = (n: string) => {
    const v = n.trim();
    if (!v || niches.includes(v)) return;
    setNiches((prev) => [...prev, v]);
  };
  const removeNiche = (n: string) =>
    setNiches((prev) => prev.filter((x) => x !== n));
  const addCustomNiche = () => {
    const v = customNiche.trim();
    if (!v || niches.includes(v)) return;
    setNiches((prev) => [...prev, v]);
    setCustomNiche("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || onSave == null) return;
    setSaving(true);
    setSaved(false);
    try {
      await onSave({
        display_name: displayName.trim(),
        location: location.trim(),
        niches,
        audience_region: audienceRegion,
        gender: gender || "",
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-[#0D0D0D]/50 border border-white/[0.06] rounded-xl p-6"
    >
      <div className="flex items-center gap-2 mb-6">
        <Target className="w-4 h-4 text-slate-400" />
        <h2 className="text-base font-semibold text-white">Creator details</h2>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className={baseLabel}>Display name</label>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className={baseInput}
            placeholder="Name shown to brands"
          />
        </div>
        <div>
          <label className={baseLabel}>
            Location <span className="text-amber-400/80">*</span>
          </label>
          <div className="relative">
            <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" />
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className={`${baseInput} pl-9`}
              placeholder="e.g. Lagos, Nigeria"
            />
          </div>
        </div>
        <div>
          <label className={baseLabel}>
            Primary niches <span className="text-amber-400/80">*</span> — select at least one
          </label>
          <div className="flex flex-wrap gap-2 mb-2">
            {(NICHES as readonly string[]).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() =>
                  niches.includes(n) ? removeNiche(n) : addNiche(n)
                }
                className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ${
                  niches.includes(n)
                    ? "bg-[#0ea5e9]/20 text-[#0ea5e9] border-[#0ea5e9]/40"
                    : "bg-white/[0.03] text-slate-400 border-white/[0.06] hover:border-white/[0.12]"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
          {niches.filter((n) => !(NICHES as readonly string[]).includes(n)).length > 0 && (
            <div className="flex flex-wrap gap-2 mb-2">
              {niches
                .filter((n) => !(NICHES as readonly string[]).includes(n))
                .map((n) => (
                  <span
                    key={n}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20 text-sm"
                  >
                    {n}
                    <button
                      type="button"
                      onClick={() => removeNiche(n)}
                      className="hover:opacity-80"
                      aria-label={`Remove ${n}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
            </div>
          )}
          <div className="flex gap-2">
            <input
              type="text"
              value={customNiche}
              onChange={(e) => setCustomNiche(e.target.value)}
              onKeyDown={(e) =>
                e.key === "Enter" && (e.preventDefault(), addCustomNiche())
              }
              placeholder="Add custom niche"
              className={`${baseInput} max-w-[200px]`}
            />
            <button
              type="button"
              onClick={addCustomNiche}
              className="px-3 py-2 rounded-lg bg-white/[0.06] text-slate-400 text-sm hover:bg-white/[0.1] hover:text-white transition-colors shrink-0"
            >
              Add
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={baseLabel}>Audience region</label>
            <select
              value={audienceRegion}
              onChange={(e) => setAudienceRegion(e.target.value)}
              className={baseInput}
            >
              {AUDIENCE_REGIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={baseLabel}>Gender</label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className={baseInput}
            >
              <option value="">—</option>
              {GENDERS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
        </div>
        {onSave != null && (
          <div className="pt-2 flex items-center gap-3">
            <button
              type="submit"
              disabled={!valid || saving}
              className="px-4 py-2.5 bg-[#0ea5e9] text-white rounded-lg text-sm font-semibold hover:bg-[#0ea5e9]/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {saving ? "Saving…" : saved ? "Saved" : "Save details"}
            </button>
            {!valid && (
              <span className="text-xs text-slate-500">
                Fill display name, location, and at least one niche.
              </span>
            )}
          </div>
        )}
      </form>
    </motion.div>
  );
}
