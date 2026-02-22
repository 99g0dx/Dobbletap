import { useState, useMemo, useEffect } from "react";
import { motion } from "motion/react";
import { Send, User, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "../../utils/supabase/client";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../ui/alert-dialog";
import { DetailsTab } from "./DetailsTab";
import { SocialTab } from "./SocialTab";
import { PackagesTab } from "./PackagesTab";
import type {
  CreatorProfileProps,
  CreatorProfileTab,
  CreatorSocialRow,
  CreatorPackageRow,
  FollowerRangeByPlatform,
} from "./types";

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
  onSaveCreatorProfile,
  accountDisplayName,
}: CreatorProfileProps) {
  const [tab, setTab] = useState<CreatorProfileTab>("details");
  const [profile, setProfile] = useState(initialProfile);
  const [social, setSocial] = useState(initialSocial);
  const [packages, setPackages] = useState(initialPackages);
  const [publishing, setPublishing] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [unpublishConfirmOpen, setUnpublishConfirmOpen] = useState(false);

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
    if (!profile?.id) return;
    if (!isLive && !complete) return; // require complete only when publishing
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

  const tabs: { id: CreatorProfileTab; label: string }[] = [
    { id: "details", label: "Details" },
    { id: "social", label: "Social Media" },
    { id: "packages", label: "Packages" },
  ];

  return (
    <div className="space-y-6">
      {/* Completion indicator — compact: avatar, progress, one CTA */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-[#0D0D0D]/50 border border-white/[0.06] rounded-xl p-4 sm:p-5"
      >
        <div className="flex flex-row items-center gap-3 sm:gap-4">
          {/* Avatar */}
          <div className="flex-shrink-0">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt="Profile"
                className="w-11 h-11 sm:w-12 sm:h-12 rounded-full object-cover border border-white/[0.08]"
              />
            ) : (
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-white/[0.06] border border-white/[0.08] flex items-center justify-center">
                <User className="w-5 h-5 text-slate-500" />
              </div>
            )}
          </div>

          {/* Progress + CTA */}
          <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-4">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs text-slate-500 shrink-0">
                {complete ? (
                  <span className="text-emerald-400 font-medium">Ready to publish</span>
                ) : (
                  <>
                    <span className="text-white font-medium">{[detailsValid, socialValid, packagesValid].filter(Boolean).length}/3</span>
                    <span className="text-slate-500">complete</span>
                  </>
                )}
              </span>
              {isLive && !syncing && (
                <span className="inline-flex items-center gap-1.5 shrink-0 px-2.5 py-1 rounded-md text-xs sm:text-sm font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" aria-hidden />
                  Live
                </span>
              )}
              {isLive && syncing && (
                <span className="inline-flex items-center gap-1.5 shrink-0 px-2.5 py-1 rounded-md text-xs sm:text-sm font-medium text-slate-400 animate-pulse border border-white/[0.06]">Syncing…</span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {isLive ? (
                <>
                  <button
                    type="button"
                    onClick={() => setUnpublishConfirmOpen(true)}
                    disabled={publishing}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-400 text-sm font-medium hover:bg-amber-500/20 disabled:opacity-50 transition-colors"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    Unpublish
                  </button>
                  <AlertDialog open={unpublishConfirmOpen} onOpenChange={setUnpublishConfirmOpen}>
                    <AlertDialogContent className="bg-[#0D0D0D] border-white/[0.08] text-white max-w-sm">
                      <AlertDialogHeader>
                        <AlertDialogTitle className="text-white flex items-center gap-2">
                          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
                          Unpublish profile?
                        </AlertDialogTitle>
                        <AlertDialogDescription className="text-slate-400">
                          Your profile will be hidden from brands. You can publish again anytime.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter className="gap-2 sm:gap-2">
                        <AlertDialogCancel className="bg-white/[0.06] border-white/[0.08] text-slate-300 hover:bg-white/[0.1] hover:text-white">
                          Keep published
                        </AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() => {
                            setUnpublishConfirmOpen(false);
                            handlePublish();
                          }}
                          className="bg-amber-500/20 text-amber-400 border border-amber-500/40 hover:bg-amber-500/30"
                        >
                          Unpublish
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handlePublish}
                  disabled={!complete || publishing}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#0ea5e9] text-white text-sm font-semibold hover:bg-[#0ea5e9]/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <Send className="w-3.5 h-3.5 shrink-0" />
                  {publishing ? "…" : "Publish"}
                </button>
              )}
            </div>
          </div>
        </div>
        <p className="text-[10px] text-slate-500 mt-2 pl-0 sm:pl-[3.25rem]">
          Photo: Account tab
        </p>
      </motion.div>

      {/* Sub-tabs */}
      <div className="border-b border-white/[0.06] -mx-1 overflow-x-auto">
        <div className="flex gap-1 min-w-0 px-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`shrink-0 px-3 sm:px-4 py-2.5 sm:py-3 text-sm font-medium transition-colors border-b-2 -mb-px ${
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

      {tab === "details" && (
        <DetailsTab
          initialProfile={profile}
          accountDisplayName={accountDisplayName}
          onSave={onSaveCreatorProfile ?? undefined}
        />
      )}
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
