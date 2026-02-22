import {
  LogOut,
  LayoutDashboard,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useBanks } from "../hooks/useBanks";
import { Currency, CURRENCIES } from "../utils/currency";
import { supabase } from "../utils/supabase/client";
import { CreatorProfile } from "./CreatorProfile";
import { ProfileAccountSections } from "./ProfileAccountSections";
import type {
  CreatorProfileRow,
  CreatorSocialRow,
  CreatorPackageRow,
} from "./CreatorProfile/types";

interface ProfileData {
  fullName: string;
  brandName: string;
  email: string;
  phone: string;
}

interface BankAccountData {
  id: string;
  bankName: string;
  bankCode?: string;
  accountNumber: string;
  accountName: string;
}

interface ManagedCreatorData {
  id: string;
  displayName: string;
  niche?: string;
  baseRate: number;
  currency: Currency;
  socialAccounts: Array<{
    id: string;
    platform: "tiktok" | "instagram" | "youtube";
    handle: string;
    followers: number;
    rateOverride?: number;
  }>;
  status: "active" | "inactive";
}

interface ProfileProps {
  referralData: {
    referralCode: string;
    totalEarnings: number;
    totalReferred: number;
    referrals: Array<{
      id: string;
      name: string;
      joinedDate: string;
      earnings: number;
      status: "active" | "inactive";
    }>;
  };
  isAuthenticated: boolean;
  onRequestAuth: (action: string) => void;
  currency?: Currency;
  onCurrencyChange?: (currency: Currency) => void;
  profile?: ProfileData;
  bankAccount?: BankAccountData;
  onSaveProfile?: (data: ProfileData) => void | Promise<void>;
  onSaveBankAccount?: (data: BankAccountData) => void | Promise<void>;
  /** Creator Profile module (creators only) */
  creatorProfile?: CreatorProfileRow | null;
  creatorSocial?: CreatorSocialRow[];
  creatorPackages?: CreatorPackageRow[];
  onRefreshCreatorProfile?: () => void;
  userId?: string;
  creatorId?: string;
  onSaveCreatorProfile?: (data: {
    display_name: string;
    location: string;
    niches: string[];
    audience_region: string;
    gender: string;
  }) => void | Promise<void>;
  onLogout?: () => void;
  onSwitchToAdmin?: () => void;
  role?: string | null;
  /** From Supabase auth user.email_confirmed_at */
  emailVerified?: boolean;
  onResendVerificationEmail?: () => void | Promise<void>;
  /** Creator tier (rising, building, pro, elite) for badge on Creator tab */
  creatorTier?: string;
  /** Tier progress for "X more to next tier" on Creator tab */
  tierProgress?: {
    tier: string;
    completed_count: number;
    next_tier: string | null;
    completions_needed_for_next: number;
  } | null;
}

export function Profile({
  referralData,
  isAuthenticated,
  onRequestAuth,
  currency = "NGN",
  onCurrencyChange,
  profile,
  bankAccount,
  onSaveProfile = () => { },
  onSaveBankAccount = () => { },
  creatorProfile = null,
  creatorSocial = [],
  creatorPackages = [],
  onRefreshCreatorProfile = () => { },
  userId = "",
  creatorId = "",
  onSaveCreatorProfile = () => { },
  onLogout,
  onSwitchToAdmin,
  role,
  emailVerified,
  onResendVerificationEmail,
  creatorTier,
  tierProgress,
}: ProfileProps) {
  const [creatorTab, setCreatorTab] = useState<"creator" | "account">(
    "account",
  );
  const [showCalculator, setShowCalculator] = useState(false);
  const [copied, setCopied] = useState<"code" | "link" | null>(null);
  const [editMode, setEditMode] = useState(false);
  const { banks, loading: banksLoading } = useBanks();

  const [draftProfile, setDraftProfile] = useState<ProfileData>({
    fullName: profile?.fullName ?? "",
    brandName: profile?.brandName ?? "",
    email: profile?.email ?? "",
    phone: profile?.phone ?? "",
  });

  const [draftBank, setDraftBank] = useState<BankAccountData>({
    id: bankAccount?.id ?? "",
    bankName: bankAccount?.bankName ?? "",
    bankCode: bankAccount?.bankCode ?? "",
    accountNumber: bankAccount?.accountNumber ?? "",
    accountName: bankAccount?.accountName ?? "",
  });

  useEffect(() => {
    if (editMode) return;
    setDraftProfile({
      fullName: profile?.fullName ?? "",
      brandName: profile?.brandName ?? "",
      email: profile?.email ?? "",
      phone: profile?.phone ?? "",
    });
    setDraftBank({
      id: bankAccount?.id ?? "",
      bankName: bankAccount?.bankName ?? "",
      bankCode: bankAccount?.bankCode ?? "",
      accountNumber: bankAccount?.accountNumber ?? "",
      accountName: bankAccount?.accountName ?? "",
    });
  }, [
    profile?.fullName,
    profile?.brandName,
    profile?.email,
    profile?.phone,
    bankAccount?.id,
    bankAccount?.bankName,
    bankAccount?.bankCode,
    bankAccount?.accountNumber,
    bankAccount?.accountName,
    editMode,
  ]);

  // Handle return from OAuth "Connect with Instagram/TikTok" — refetch and toast, then clear URL param
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const connected = params.get("connected");
    const connectError = params.get("connect");
    if (connected === "instagram" || connected === "tiktok") {
      onRefreshCreatorProfile();
      toast.success(`${connected === "instagram" ? "Instagram" : "TikTok"} connected. Follower count updated.`);
      params.delete("connected");
      const next = params.toString() ? `?${params.toString()}` : window.location.pathname;
      window.history.replaceState(null, "", next);
    } else if (connectError) {
      onRefreshCreatorProfile();
      if (connectError.endsWith("_denied")) {
        toast.info("Connect was cancelled.");
      } else {
        toast.error("Could not connect account. Try again.");
      }
      params.delete("connect");
      const next = params.toString() ? `?${params.toString()}` : window.location.pathname;
      window.history.replaceState(null, "", next);
    }
  }, [onRefreshCreatorProfile]);

  const initials = useMemo(() => {
    const parts = (draftProfile.brandName || draftProfile.fullName || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    return (
      (parts[0]?.[0] ?? "D").toUpperCase() +
      (parts[1]?.[0] ?? "T").toUpperCase()
    );
  }, [draftProfile.brandName, draftProfile.fullName]);

  const baseUrl =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://dobbletap.com";
  const referralLink = `${baseUrl}/join/${referralData.referralCode || ""}`;

  const copyToClipboard = async (text: string): Promise<boolean> => {
    if (typeof window === "undefined") return false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      /* clipboard API failed (e.g. non-secure context) */
    }
    try {
      const el = document.createElement("textarea");
      el.value = text;
      el.setAttribute("readonly", "");
      el.style.position = "absolute";
      el.style.left = "-9999px";
      document.body.appendChild(el);
      el.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(el);
      return ok;
    } catch {
      return false;
    }
  };

  const handleCopyCode = async () => {
    if (!referralData.referralCode) return;
    if (await copyToClipboard(referralData.referralCode)) {
      setCopied("code");
      toast.success("Code copied");
      setTimeout(() => setCopied(null), 2000);
    }
  };

  const handleCopyLink = async () => {
    if (!referralData.referralCode) return;
    if (await copyToClipboard(referralLink)) {
      setCopied("link");
      toast.success("Link copied");
      setTimeout(() => setCopied(null), 2000);
    }
  };

  const handleShareReferral = async () => {
    if (!referralData.referralCode) return;
    const sharePayload = {
      title: "Join Dobble Tap",
      text: `Join me on Dobble Tap and earn from brand campaigns. Use my code: ${referralData.referralCode}`,
      url: referralLink,
    };
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share(sharePayload);
        setCopied("link");
        setTimeout(() => setCopied(null), 2000);
      } catch (e) {
        if ((e as Error).name !== "AbortError") {
          if (await copyToClipboard(referralLink)) {
            setCopied("link");
            setTimeout(() => setCopied(null), 2000);
          }
        }
      }
    } else {
      if (await copyToClipboard(referralLink)) {
        setCopied("link");
        setTimeout(() => setCopied(null), 2000);
      }
    }
  };

  const handleSave = async () => {
    if (!isAuthenticated) {
      onRequestAuth("save profile");
    } else {
      await onSaveProfile(draftProfile);
      if (
        draftBank.bankName &&
        draftBank.accountNumber &&
        draftBank.accountName
      ) {
        await onSaveBankAccount(draftBank);
      }
      setEditMode(false);
    }
  };

  const AVATAR_MAX_BYTES = 5 * 1024 * 1024; // 5 MB
  const syncCreatorToDTTracker = async () => {
    if (!creatorId) return;
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData?.session?.access_token) return;
    const baseUrl = import.meta.env.VITE_SUPABASE_URL;
    if (!baseUrl) return;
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
    }
  };

  const handleAvatarChange = async (file: File) => {
    if (!creatorId) return;
    if (file.size > AVATAR_MAX_BYTES) {
      toast.error("Image must be under 5 MB");
      return;
    }
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file");
      return;
    }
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

      await syncCreatorToDTTracker();
      onRefreshCreatorProfile();
      toast.success("Profile picture updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    }
  };

  const handleAvatarRemove = async () => {
    if (!creatorId) return;
    try {
      const { error } = await supabase
        .from("creator_profiles")
        .update({ avatar_url: null, updated_at: new Date().toISOString() })
        .eq("user_id", creatorId);
      if (error) throw error;
      await syncCreatorToDTTracker();
      onRefreshCreatorProfile();
      toast.success("Profile photo removed");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to remove photo");
    }
  };

  /** Creators: Creator Profile | Account tabs. Agencies: single page. */
  {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <header className="mb-8">
          <h1 className="text-2xl font-bold text-white tracking-tight">Profile</h1>
          <p className="mt-1 text-sm text-slate-500">
            {creatorTab === "account"
              ? "Manage your account, bank details, and referral link."
              : "Your creator details, social accounts, and packages for brands."}
          </p>
        </header>

        <nav className="flex gap-1 mb-8 border-b border-white/[0.06]" aria-label="Profile sections">
          <button
            type="button"
            onClick={() => setCreatorTab("account")}
            className={`px-4 py-3 text-sm font-medium transition-colors border-b-2 -mb-px rounded-t-lg ${
              creatorTab === "account"
                ? "text-white border-[#0ea5e9] bg-white/[0.02]"
                : "text-slate-400 border-transparent hover:text-slate-300"
            }`}
          >
            Account
          </button>
          <button
            type="button"
            onClick={() => setCreatorTab("creator")}
            className={`px-4 py-3 text-sm font-medium transition-colors border-b-2 -mb-px rounded-t-lg ${
              creatorTab === "creator"
                ? "text-white border-[#0ea5e9] bg-white/[0.02]"
                : "text-slate-400 border-transparent hover:text-slate-300"
            }`}
          >
            Creator Profile
          </button>
        </nav>
        {creatorTab === "creator" && userId && creatorId && (
          <>
            {(creatorTier || tierProgress) && (
              <div className="mb-4 bg-[#0D0D0D]/50 border border-white/[0.06] rounded-xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold ${
                      creatorTier === "elite"
                        ? "bg-amber-500/20 text-amber-400"
                        : creatorTier === "pro"
                          ? "bg-sky-500/20 text-sky-400"
                          : creatorTier === "building"
                            ? "bg-emerald-500/20 text-emerald-400"
                            : "bg-slate-500/20 text-slate-400"
                    }`}
                  >
                    {creatorTier === "elite"
                      ? "Elite"
                      : creatorTier === "pro"
                        ? "Pro"
                        : creatorTier === "building"
                          ? "Building"
                          : "Rising"}{" "}
                    Creator
                  </span>
                  {tierProgress?.tier === "elite" ? (
                    <span className="text-xs text-emerald-400 font-medium">Top tier reached</span>
                  ) : tierProgress?.next_tier && tierProgress.completions_needed_for_next > 0 ? (
                    <span className="text-xs text-slate-500">
                      {tierProgress.completions_needed_for_next} more to{" "}
                      {tierProgress.next_tier === "elite"
                        ? "Elite"
                        : tierProgress.next_tier === "pro"
                          ? "Pro"
                          : "Building"}
                    </span>
                  ) : null}
                </div>
                {tierProgress && (
                  tierProgress.tier === "elite" ? (
                    <div className="w-full h-1.5 bg-amber-400/20 rounded-full overflow-hidden">
                      <div className="h-full w-full bg-amber-400 rounded-full" />
                    </div>
                  ) : tierProgress.next_tier &&
                    (tierProgress.completed_count + tierProgress.completions_needed_for_next) > 0 ? (
                    <>
                      <div className="w-full h-1.5 bg-white/[0.06] rounded-full overflow-hidden mb-1.5">
                        <div
                          className={`h-full rounded-full transition-all ${
                            creatorTier === "pro"
                              ? "bg-sky-400"
                              : creatorTier === "building"
                                ? "bg-emerald-400"
                                : "bg-slate-400"
                          }`}
                          style={{
                            width: `${Math.min(100, Math.round(
                              (tierProgress.completed_count /
                                (tierProgress.completed_count + tierProgress.completions_needed_for_next)) * 100
                            ))}%`,
                          }}
                        />
                      </div>
                      <div className="text-xs text-slate-600">
                        {tierProgress.completed_count} campaign{tierProgress.completed_count !== 1 ? "s" : ""} completed
                      </div>
                    </>
                  ) : null
                )}
              </div>
            )}
            <CreatorProfile
              userId={userId}
              creatorId={creatorId}
              initialProfile={creatorProfile ?? null}
              initialSocial={creatorSocial}
              initialPackages={creatorPackages}
              currency={currency ?? "NGN"}
              onRefresh={onRefreshCreatorProfile}
              onSaveCreatorProfile={onSaveCreatorProfile}
              accountDisplayName={draftProfile.brandName || draftProfile.fullName}
            />
          </>
        )}
        {creatorTab === "account" && (
          <div className="space-y-6">
            <div className="mb-6">
              <div className="bg-[#0D0D0D]/50 border border-white/[0.06] rounded-xl p-4 sm:p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-white mb-0.5">
                      Preferred Currency
                    </h3>
                    <p className="text-xs text-slate-500">
                      Default for payments and earnings
                    </p>
                  </div>
                  <select
                    value={currency}
                    onChange={(e) =>
                      onCurrencyChange?.(e.target.value as Currency)
                    }
                    className="w-full sm:w-auto min-w-0 px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-sm text-white focus:border-[#0ea5e9] focus:outline-none transition-colors"
                  >
                    {Object.entries(CURRENCIES).map(([code, info]) => (
                      <option key={code} value={code}>
                        {info.symbol} {info.name} ({code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
            <ProfileAccountSections
              profile={profile}
              bankAccount={bankAccount}
              draftProfile={draftProfile}
              setDraftProfile={setDraftProfile}
              draftBank={draftBank}
              setDraftBank={setDraftBank}
              editMode={editMode}
              setEditMode={setEditMode}
              onSave={handleSave}
              initials={initials}
              avatarUrl={creatorProfile?.avatar_url ?? null}
              onAvatarChange={creatorId ? handleAvatarChange : undefined}
              onAvatarRemove={creatorId ? handleAvatarRemove : undefined}
              referralData={referralData}
              copied={copied}
              onCopyCode={handleCopyCode}
              onCopyLink={handleCopyLink}
              onShareReferral={handleShareReferral}
              isAuthenticated={isAuthenticated}
              onRequestAuth={onRequestAuth}
              banks={banks}
              banksLoading={banksLoading}
              currency={currency}
              emailVerified={emailVerified}
              onResendVerificationEmail={onResendVerificationEmail}
            />

            {/* Account Management Actions */}
            <div className="pt-6 border-t border-white/[0.06] space-y-3">
              {role === "admin" && onSwitchToAdmin && (
                <button
                  onClick={onSwitchToAdmin}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-blue-600/10 text-blue-400 rounded-xl text-sm font-semibold hover:bg-blue-600/20 transition-all border border-blue-600/20"
                >
                  <LayoutDashboard className="w-4 h-4" />
                  Switch to Admin Dashboard
                </button>
              )}
              {onLogout && (
                <button
                  onClick={onLogout}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-red-500/10 text-red-400 rounded-xl text-sm font-semibold hover:bg-red-500/20 transition-all border border-red-500/20"
                >
                  <LogOut className="w-4 h-4" />
                  Log Out
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }
}
