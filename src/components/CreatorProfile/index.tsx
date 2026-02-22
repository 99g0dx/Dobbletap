import { useState, useMemo, useEffect, useRef } from "react";
import { motion } from "motion/react";
import { CheckCircle2, Circle, Send, Target, Camera } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "../../utils/supabase/client";
import { SocialTab } from "./SocialTab";
import { PackagesTab } from "./PackagesTab";
import type {
  CreatorProfileProps,
  CreatorProfileTab,
  CreatorSocialRow,
  CreatorPackageRow,
  FollowerRangeByPlatform,
} from "./types";

const AVATAR_MAX_BYTES = 5 * 1024 * 1024; // 5 MB

function buildFollowerRangeByPlatform(
  social: { platform: string; follower_range: string }[],
): FollowerRangeByPlatform {
  const out: FollowerRangeByPlatform = {};
  for (const r of social) {
    if (r.platform === "instagram" || r.platform === "tiktok") {
      out[r.platform] = r.follower_range;
    }
  }
  return out;
}

export function CreatorProfile({
  userId,
  creatorId,
  initialProfile,
  initialSocial,
  initialPackages,
  currency,
}: CreatorProfileProps) {
  const [tab, setTab] = useState<CreatorProfileTab>("social");
  const [profile, setProfile] = useState(initialProfile);
  const [social, setSocial] = useState(initialSocial);
  const [packages, setPackages] = useState(initialPackages);
  const [publishing, setPublishing] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const followerRangeByPlatform = useMemo(
    () => buildFollowerRangeByPlatform(social),
    [social],
  );

  useEffect(() => {
    setProfile(initialProfile);
    setSocial(initialSocial);
    setPackages(initialPackages);
  }, [initialProfile, initialSocial, initialPackages]);

  const detailsValid = useMemo(() => {
    const p = profile;
    if (!p) return false;
    const loc = (p.location ?? "").trim();
    const n = p.niches ?? [];
    return loc.length > 0 && n.length >= 1;
  }, [profile]);

  const socialValid = (social?.length ?? 0) >= 1;
  const packagesValid = (packages?.length ?? 0) >= 1;
  const complete = detailsValid && socialValid && packagesValid;
  const isLive = profile?.status === "live";
  const avatarUrl = profile?.avatar_url ?? null;

  const syncWithDTTracker = async () => {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData?.session?.access_token) return;
    const baseUrl = import.meta.env.VITE_SUPABASE_URL;
    if (!baseUrl) return;
    setSyncing(true);
    try {
      const syncRes = await fetch(
        `${baseUrl}/functions/v1/make-server-8061e72e/sync/creator-sync`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${sessionData.session.access_token}`,
          },
          body: JSON.stringify({ creatorIds: [creatorId] }),
        },
      );
      const syncJson = await syncRes.json().catch(() => ({}));
      if (!syncRes.ok || syncJson.failed > 0) {
        console.warn("[sync] DTTracker sync failed:", syncJson.errors?.[0] ?? syncJson.error);
      }
    } catch (err) {
      console.warn("[sync] DTTracker sync error:", err);
    } finally {
      setSyncing(false);
    }
  };

  // Targeted refetch — avoids triggering the full App.tsx refreshSeq reload
  const refetchSocial = async () => {
    const { data } = await supabase
      .from("creator_social_accounts")
      .select("*")
      .eq("creator_id", creatorId);
    if (data) setSocial(data as CreatorSocialRow[]);
  };

  const refetchPackages = async () => {
    const { data } = await supabase
      .from("creator_packages")
      .select("*")
      .eq("creator_id", creatorId);
    if (data) setPackages(data as CreatorPackageRow[]);
  };

  const handleSocialSave = async () => {
    await refetchSocial();
    if (isLive) syncWithDTTracker();
  };

  const handlePackagesSave = () => refetchPackages();

  const handlePublish = async () => {
    if (!complete || !profile?.id) return;
    setPublishing(true);
    try {
      const newStatus = isLive ? "draft" : "live";
      const { error } = await supabase
        .from("creator_profiles")
        .update({ status: newStatus, updated_at: new Date().toISOString() })
        .eq("id", profile.id);
      if (error) throw error;
      setProfile((p) => (p ? { ...p, status: newStatus } : null));
      toast.success(`Profile ${newStatus === "live" ? "published" : "unpublished"}`);
      syncWithDTTracker();
    } finally {
      setPublishing(false);
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > AVATAR_MAX_BYTES) {
      toast.error("Image must be under 5 MB");
      e.target.value = "";
      return;
    }
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file");
      e.target.value = "";
      return;
    }
    setAvatarUploading(true);
    try {
      const ext = file.name.split(".").pop() ?? "jpg";
      const path = `${creatorId}/avatar.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from("creator-avatars")
        .upload(path, file, { upsert: true, contentType: file.type });
      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from("creator-avatars")
        .getPublicUrl(path);
      const publicUrl = `${urlData.publicUrl}?t=${Date.now()}`;

      const { error: updateError } = await supabase
        .from("creator_profiles")
        .update({ avatar_url: publicUrl, updated_at: new Date().toISOString() })
        .eq("user_id", creatorId);
      if (updateError) throw updateError;

      setProfile((p) => (p ? { ...p, avatar_url: publicUrl } : null));
      toast.success("Profile picture updated");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload failed";
      toast.error(msg);
    } finally {
      setAvatarUploading(false);
      e.target.value = "";
    }
  };

  const tabs: { id: CreatorProfileTab; label: string }[] = [
    { id: "social", label: "Social Media" },
    { id: "packages", label: "Packages" },
  ];

  return (
    <div className="space-y-6">
      {/* Completion indicator */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-[#0D0D0D]/50 border border-white/[0.06] rounded-xl p-6"
      >
        <div className="flex items-start gap-4 mb-4">
          {/* Avatar */}
          <div className="relative flex-shrink-0">
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              disabled={avatarUploading}
              className="w-16 h-16 rounded-full overflow-hidden bg-white/[0.06] border border-white/[0.08] flex items-center justify-center group relative"
              title="Change profile picture"
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt="Profile"
                  className="w-full h-full object-cover"
                />
              ) : (
                <Camera className="w-5 h-5 text-slate-500 group-hover:text-slate-300 transition-colors" />
              )}
              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-full">
                {avatarUploading
                  ? <span className="text-[10px] text-white">…</span>
                  : <Camera className="w-4 h-4 text-white" />
                }
              </div>
            </button>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleAvatarChange}
            />
            <span className="absolute -bottom-4 left-1/2 -translate-x-1/2 text-[10px] text-slate-500 whitespace-nowrap">
              Max 5 MB
            </span>
          </div>

          <div className="flex-1 pt-1">
            <div className="flex items-center gap-2 mb-3">
              <Target className="w-4 h-4 text-slate-400" />
              <h2 className="text-base font-semibold text-white">Profile completion</h2>
            </div>
            <div className="flex flex-wrap items-center gap-4 mb-4">
              {[
                { done: detailsValid, label: "Details" },
                { done: socialValid, label: "1+ social" },
                { done: packagesValid, label: "1+ package" },
              ].map(({ done, label }) => (
                <div key={label} className="flex items-center gap-1.5">
                  {done ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Circle className="w-4 h-4 text-slate-500" />
                  )}
                  <span className={`text-xs ${done ? "text-emerald-400" : "text-slate-500"}`}>
                    {label}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handlePublish}
                disabled={!complete || publishing}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0ea5e9] text-white text-sm font-semibold hover:bg-[#0ea5e9]/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <Send className="w-4 h-4" />
                {publishing ? "…" : isLive ? "Unpublish" : "Publish"}
              </button>
              {isLive && !syncing && (
                <span className="text-xs text-emerald-400 font-medium">
                  Live — visible to brands
                </span>
              )}
              {isLive && syncing && (
                <span className="text-xs text-slate-400 font-medium animate-pulse">
                  Syncing…
                </span>
              )}
              {!complete && (
                <span className="text-xs text-slate-500">
                  Complete all steps to publish
                </span>
              )}
            </div>
          </div>
        </div>
      </motion.div>

      {/* Sub-tabs */}
      <div className="border-b border-white/[0.06]">
        <div className="flex gap-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-4 py-3 text-sm font-medium transition-colors border-b-2 -mb-px ${
                tab === t.id
                  ? "text-white border-[#0ea5e9]"
                  : "text-slate-400 border-transparent hover:text-slate-300"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === "social" && (
        <SocialTab
          creatorId={creatorId}
          initial={social}
          onSave={handleSocialSave}
        />
      )}
      {tab === "packages" && (
        <PackagesTab
          creatorId={creatorId}
          initial={packages}
          currency={currency}
          followerRangeByPlatform={followerRangeByPlatform}
          onSave={handlePackagesSave}
        />
      )}
    </div>
  );
}
