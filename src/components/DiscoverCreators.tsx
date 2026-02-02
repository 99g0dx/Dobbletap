import { Search, Users, ExternalLink, X, Instagram, Youtube, Globe } from "lucide-react";
import { motion } from "motion/react";
import { useState, useEffect } from "react";
import { supabase } from "../utils/supabase/client";
import { formatCurrency, Currency } from "../utils/currency";

function PlatformIcon({ platform, className = "w-4 h-4" }: { platform: string; className?: string }) {
  const p = platform.toLowerCase();
  if (p === "tiktok") {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
        <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
      </svg>
    );
  }
  if (p === "instagram") return <Instagram className={className} />;
  if (p === "youtube") return <Youtube className={className} />;
  if (p === "twitter") return <Globe className={className} />;
  if (p === "website") return <Globe className={className} />;
  return null;
}

function getSocialProfileUrl(platform: string, handle: string): string | null {
  const h = handle.replace(/^@/, "").trim();
  if (!h) return null;
  const p = platform.toLowerCase();
  if (p === "tiktok") return `https://www.tiktok.com/@${h}`;
  if (p === "instagram") return `https://www.instagram.com/${h}`;
  if (p === "youtube") return `https://www.youtube.com/@${h}`;
  if (p === "twitter") return `https://twitter.com/${h}`;
  if (p === "website") return /^https?:\/\//i.test(h) ? h : `https://${h}`;
  return null;
}

interface DiscoverSocial {
  platform: string;
  handle: string;
  followers?: number;
  followerRange?: string;
}

interface DiscoverCreatorRow {
  id: string;
  displayName: string;
  niche: string | null;
  baseRate: number;
  currency: string;
  socials: DiscoverSocial[];
}

interface DiscoverCreatorsProps {
  currency?: Currency;
}

export function DiscoverCreators({ currency = "NGN" }: DiscoverCreatorsProps) {
  const [creators, setCreators] = useState<DiscoverCreatorRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCreator, setSelectedCreator] = useState<DiscoverCreatorRow | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);

      // 1. Agency roster: managed_creators + managed_creator_social_accounts
      const { data: mcRows } = await supabase
        .from("managed_creators")
        .select("id, creator_id, display_name, niche, base_rate, currency")
        .order("created_at", { ascending: false });
      const mcIds = (mcRows ?? []).map((r: any) => r.id);
      let mcSocials: any[] = [];
      if (mcIds.length > 0) {
        const { data: socialRows } = await supabase
          .from("managed_creator_social_accounts")
          .select("managed_creator_id, platform, handle, followers")
          .in("managed_creator_id", mcIds);
        mcSocials = socialRows ?? [];
      }
      const socialsByMc = mcSocials.reduce((acc: Record<string, any[]>, s: any) => {
        const id = s.managed_creator_id;
        if (!acc[id]) acc[id] = [];
        acc[id].push(s);
        return acc;
      }, {});
      const managedRows: DiscoverCreatorRow[] = (mcRows ?? []).map((mc: any) => ({
        id: `mc-${mc.id}`,
        displayName: mc.display_name ?? "Creator",
        niche: mc.niche ?? null,
        baseRate: Number(mc.base_rate ?? 0),
        currency: mc.currency ?? "NGN",
        socials: (socialsByMc[mc.id] ?? []).map((s: any) => ({
          platform: s.platform,
          handle: s.handle,
          followers: Number(s.followers ?? 0),
        })),
      }));
      const linkedCreatorIds = new Set(
        (mcRows ?? []).map((r: any) => r.creator_id).filter(Boolean),
      );

      // 2. Platform creators: creators + creator_social_accounts (exclude those already in agency roster)
      const { data: creatorRows } = await supabase
        .from("creators")
        .select("creator_id, display_name, niche, base_rate, currency")
        .order("created_at", { ascending: false });
      const creatorIds = (creatorRows ?? []).map((r: any) => r.creator_id);
      let creatorSocials: any[] = [];
      if (creatorIds.length > 0) {
        const { data: csRows } = await supabase
          .from("creator_social_accounts")
          .select("creator_id, platform, handle, follower_range")
          .in("creator_id", creatorIds);
        creatorSocials = csRows ?? [];
      }
      const socialsByCreator = creatorSocials.reduce((acc: Record<string, any[]>, s: any) => {
        const id = s.creator_id;
        if (!acc[id]) acc[id] = [];
        acc[id].push(s);
        return acc;
      }, {});
      const platformRows: DiscoverCreatorRow[] = (creatorRows ?? [])
        .filter((c: any) => !linkedCreatorIds.has(c.creator_id))
        .map((c: any) => ({
          id: `creator-${c.creator_id}`,
          displayName: c.display_name ?? "Creator",
          niche: c.niche ?? null,
          baseRate: Number(c.base_rate ?? 0),
          currency: c.currency ?? "NGN",
          socials: (socialsByCreator[c.creator_id] ?? []).map((s: any) => ({
            platform: s.platform,
            handle: s.handle,
            followerRange: s.follower_range ?? undefined,
          })),
        }));

      setCreators([...managedRows, ...platformRows]);
      setLoading(false);
    };
    load();
  }, []);

  const filtered = creators.filter(
    (c) =>
      c.displayName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.niche ?? "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.socials.some((s) => s.handle.toLowerCase().includes(searchQuery.toLowerCase())),
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white mb-1">Discover creators</h1>
        <p className="text-sm text-slate-400">
          Browse all creators on the platform — agency roster and individual creators — for campaign opportunities.
        </p>
      </div>
      <div className="mb-6 relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
        <input
          type="text"
          placeholder="Search by name, niche, or handle..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-sm text-white placeholder-slate-500 focus:border-[#0ea5e9] focus:outline-none"
        />
      </div>
      {loading ? (
        <div className="py-12 text-center text-slate-400">Loading…</div>
      ) : filtered.length === 0 ? (
        <div className="py-20 text-center">
          <div className="w-12 h-12 rounded-xl bg-white/[0.03] flex items-center justify-center mx-auto mb-4">
            <Users className="w-6 h-6 text-slate-600" />
          </div>
          <h3 className="text-base font-medium text-white mb-1">No creators found</h3>
          <p className="text-sm text-slate-500">No creators found. Creators will appear here when they join or are added by agencies.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((creator, index) => (
            <motion.div
              key={creator.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.03 }}
              role="button"
              tabIndex={0}
              onClick={() => setSelectedCreator(creator)}
              onKeyDown={(e) => e.key === "Enter" && setSelectedCreator(creator)}
              className="bg-[#0D0D0D]/50 border border-white/[0.06] rounded-xl p-5 cursor-pointer hover:border-white/[0.12] transition-colors active:bg-white/[0.03]"
            >
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#0ea5e9] to-purple-500 flex items-center justify-center text-white font-bold text-lg flex-shrink-0">
                    {creator.displayName.charAt(0)}
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-white">{creator.displayName}</h3>
                    {creator.niche && <p className="text-sm text-slate-400">{creator.niche}</p>}
                    <p className="text-sm text-[#0ea5e9] font-medium mt-1">
                      Base rate: {formatCurrency(creator.baseRate, (creator.currency as Currency) || currency)}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {creator.socials.map((s, i) => {
                    const url = getSocialProfileUrl(s.platform, s.handle);
                    const content = (
                      <>
                        {s.platform}: @{s.handle}
                        {s.followers != null && s.followers > 0 && ` · ${s.followers.toLocaleString()} followers`}
                        {((s.followers == null || s.followers === 0) && s.followerRange) && ` · ${s.followerRange}`}
                      </>
                    );
                    if (url) {
                      return (
                        <a
                          key={i}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="px-2 py-1 rounded-md text-xs font-medium bg-white/[0.06] text-slate-300 border border-white/[0.06] hover:border-[#0ea5e9]/40 hover:text-white transition-colors inline-flex items-center gap-1.5"
                          title={`Open ${s.platform}`}
                        >
                          <PlatformIcon platform={s.platform} className="w-3.5 h-3.5 flex-shrink-0" />
                          {content}
                          <ExternalLink className="w-3 h-3 flex-shrink-0 opacity-70" />
                        </a>
                      );
                    }
                    return (
                      <span
                        key={i}
                        className="px-2 py-1 rounded-md text-xs font-medium bg-white/[0.06] text-slate-300 border border-white/[0.06] inline-flex items-center gap-1.5"
                      >
                        <PlatformIcon platform={s.platform} className="w-3.5 h-3.5 flex-shrink-0" />
                        {content}
                      </span>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {selectedCreator && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-4"
          onClick={() => setSelectedCreator(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Creator details"
        >
          <div
            className="bg-[#0D0D0D] border border-white/[0.12] rounded-t-2xl sm:rounded-2xl w-full max-w-md max-h-[85vh] overflow-y-auto shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 bg-[#0D0D0D] border-b border-white/[0.06] px-5 py-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">{selectedCreator.displayName}</h2>
              <button
                type="button"
                onClick={() => setSelectedCreator(null)}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              {selectedCreator.niche && (
                <p className="text-sm text-slate-400">{selectedCreator.niche}</p>
              )}
              <p className="text-sm text-[#0ea5e9] font-medium">
                Base rate: {formatCurrency(selectedCreator.baseRate, (selectedCreator.currency as Currency) || currency)}
              </p>
              <div>
                <h3 className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-2">Socials</h3>
                <div className="flex flex-wrap gap-2">
                  {selectedCreator.socials.map((s, i) => {
                    const url = getSocialProfileUrl(s.platform, s.handle);
                    if (url) {
                      return (
                        <a
                          key={i}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-white/[0.06] text-slate-300 border border-white/[0.06] hover:border-[#0ea5e9]/40 hover:text-white transition-colors"
                        >
                          <PlatformIcon platform={s.platform} className="w-5 h-5 flex-shrink-0" />
                          {s.platform}: @{s.handle}
                          <ExternalLink className="w-4 h-4 opacity-70" />
                        </a>
                      );
                    }
                    return (
                      <span
                        key={i}
                        className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-white/[0.06] text-slate-300 border border-white/[0.06]"
                      >
                        <PlatformIcon platform={s.platform} className="w-5 h-5 flex-shrink-0" />
                        {s.platform}: @{s.handle}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
