import {
  LogOut,
  LayoutDashboard,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useBanks } from "../hooks/useBanks";
import { Currency, CURRENCIES } from "../utils/currency";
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

  const handlePhotoUpload = () => {
    if (!isAuthenticated) {
      onRequestAuth("upload profile photo");
    } else {
      // Handle upload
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

  /** Creators: Creator Profile | Account tabs. Agencies: single page. */
  {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="text-2xl font-bold text-white mb-6">Profile</h1>
        <div className="flex gap-1 mb-6 border-b border-white/[0.06]">
          <button
            type="button"
            onClick={() => setCreatorTab("account")}
            className={`px-4 py-3 text-sm font-medium transition-colors border-b-2 -mb-px ${creatorTab === "account"
              ? "text-white border-[#0ea5e9]"
              : "text-slate-400 border-transparent hover:text-slate-300"
              }`}
          >
            Account
          </button>
          <button
            type="button"
            onClick={() => setCreatorTab("creator")}
            className={`px-4 py-3 text-sm font-medium transition-colors border-b-2 -mb-px ${creatorTab === "creator"
              ? "text-white border-[#0ea5e9]"
              : "text-slate-400 border-transparent hover:text-slate-300"
              }`}
          >
            Creator Profile
          </button>
        </div>
        {creatorTab === "creator" && userId && creatorId && (
          <>
            {(creatorTier || tierProgress) && (
              <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
                <span
                  className={`inline-flex items-center px-2.5 py-1 rounded-md font-medium ${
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
                {tierProgress?.next_tier && tierProgress.completions_needed_for_next > 0 && (
                  <span className="text-slate-400">
                    {tierProgress.completions_needed_for_next} more to{" "}
                    {tierProgress.next_tier === "elite"
                      ? "Elite"
                      : tierProgress.next_tier === "pro"
                        ? "Pro"
                        : tierProgress.next_tier === "building"
                          ? "Building"
                          : tierProgress.next_tier}
                  </span>
                )}
                {tierProgress?.tier === "elite" && (
                  <span className="text-slate-400">Top tier reached.</span>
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
          />
          </>
        )}
        {creatorTab === "account" && (
          <div className="space-y-6">
            <div className="mb-6">
              <div className="bg-[#0D0D0D]/50 border border-white/[0.06] rounded-xl p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-white mb-1">
                      Preferred Currency
                    </h3>
                    <p className="text-xs text-slate-500">
                      Set your default currency for payments and earnings
                    </p>
                  </div>
                  <select
                    value={currency}
                    onChange={(e) =>
                      onCurrencyChange?.(e.target.value as Currency)
                    }
                    className="px-4 py-2 bg-white/[0.03] border border-white/[0.06] rounded-lg text-sm text-white focus:border-[#0ea5e9] focus:outline-none transition-colors"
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
              onPhotoUpload={handlePhotoUpload}
              initials={initials}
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
              creatorProfile={creatorProfile}
              userId={userId}
              creatorId={creatorId}
              onSaveCreatorProfile={
                onSaveCreatorProfile
              }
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

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-2xl font-bold text-white mb-8">Profile</h1>

      <div className="space-y-6">
        {/* Currency Selector */}
        <div className="bg-[#0D0D0D]/50 border border-white/[0.06] rounded-xl p-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-white mb-1">
                Preferred Currency
              </h3>
              <p className="text-xs text-slate-500">
                Set your default currency for payments and earnings
              </p>
            </div>
            <select
              value={currency}
              onChange={(e) => onCurrencyChange?.(e.target.value as Currency)}
              className="px-4 py-2 bg-white/[0.03] border border-white/[0.06] rounded-lg text-sm text-white focus:border-[#0ea5e9] focus:outline-none transition-colors"
            >
              {Object.entries(CURRENCIES).map(([code, info]) => (
                <option key={code} value={code}>
                  {info.symbol} {info.name} ({code})
                </option>
              ))}
            </select>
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
          onPhotoUpload={handlePhotoUpload}
          initials={initials}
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

    </div>
  );
}
