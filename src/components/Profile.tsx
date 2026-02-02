import {
  LogOut,
  LayoutDashboard,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ManagedCreatorsList } from "./ManagedCreatorsList";
import { AddCreatorModal } from "./AddCreatorModal";
import { ManageCreatorModal } from "./ManageCreatorModal";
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
  managedCreators?: ManagedCreatorData[];
  onAddCreator?: (data: any) => void;
  onUpdateCreator?: (
    creatorId: string,
    data: Partial<ManagedCreatorData>,
  ) => void;
  onDeleteCreator?: (creatorId: string) => void;
  onAddSocialAccount?: (creatorId: string, account: any) => void;
  onUpdateSocialAccount?: (
    creatorId: string,
    accountId: string,
    data: any,
  ) => void;
  onDeleteSocialAccount?: (creatorId: string, accountId: string) => void;
  onManageCreator?: (creatorId: string) => void;
  onViewCampaigns?: (creatorId: string) => void;
  accountType?: "creator" | "agency" | "brand";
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
  managedCreators = [],
  onAddCreator = () => { },
  onUpdateCreator = () => { },
  onDeleteCreator = () => { },
  onAddSocialAccount = () => { },
  onUpdateSocialAccount = () => { },
  onDeleteSocialAccount = () => { },
  onManageCreator = () => { },
  onViewCampaigns = () => { },
  accountType = "creator",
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
}: ProfileProps) {
  const [creatorTab, setCreatorTab] = useState<"creator" | "account">(
    "account",
  );
  const [showCalculator, setShowCalculator] = useState(false);
  const [showAddCreatorModal, setShowAddCreatorModal] = useState(false);
  const [showManageCreatorModal, setShowManageCreatorModal] = useState(false);
  const [selectedCreatorId, setSelectedCreatorId] = useState<string | null>(
    null,
  );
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

  const selectedCreator =
    managedCreators.find((c) => c.id === selectedCreatorId) || null;

  const handleManageCreator = (creatorId: string) => {
    setSelectedCreatorId(creatorId);
    setShowManageCreatorModal(true);
    onManageCreator(creatorId);
  };

  const handleCloseManageModal = () => {
    setShowManageCreatorModal(false);
    setSelectedCreatorId(null);
  };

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
  if (accountType === "creator") {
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
          <CreatorProfile
            userId={userId}
            creatorId={creatorId}
            initialProfile={creatorProfile ?? null}
            initialSocial={creatorSocial}
            initialPackages={creatorPackages}
            currency={currency ?? "NGN"}
            onRefresh={onRefreshCreatorProfile}
          />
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
              accountType="creator"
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
                accountType === "creator" ? onSaveCreatorProfile : undefined
              }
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
          accountType={accountType}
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
        />

        {/* Managed Creators (agency only) */}
        {accountType === "agency" && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="bg-[#0D0D0D]/50 border border-white/[0.06] rounded-xl p-6"
          >
            <ManagedCreatorsList
              creators={managedCreators}
              onAddCreator={() => setShowAddCreatorModal(true)}
              onManageCreator={handleManageCreator}
              onViewCampaigns={onViewCampaigns}
            />
          </motion.div>
        )}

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

      {/* Agency Modals */}
      {accountType === "agency" && (
        <>
          <AddCreatorModal
            isOpen={showAddCreatorModal}
            onClose={() => setShowAddCreatorModal(false)}
            onSave={(data) => {
              onAddCreator(data);
              setShowAddCreatorModal(false);
            }}
            defaultCurrency={currency}
          />
          <ManageCreatorModal
            isOpen={showManageCreatorModal}
            onClose={handleCloseManageModal}
            creator={selectedCreator}
            onSave={(data) => {
              if (selectedCreatorId) {
                onUpdateCreator(selectedCreatorId, data);
              }
              handleCloseManageModal();
            }}
            onDelete={() => {
              if (selectedCreatorId) {
                onDeleteCreator(selectedCreatorId);
              }
              handleCloseManageModal();
            }}
            onAddSocialAccount={(account) => {
              if (selectedCreatorId) {
                onAddSocialAccount(selectedCreatorId, account);
              }
            }}
            onUpdateSocialAccount={(accountId, data) => {
              if (selectedCreatorId) {
                onUpdateSocialAccount(selectedCreatorId, accountId, data);
              }
            }}
            onDeleteSocialAccount={(accountId) => {
              if (selectedCreatorId) {
                onDeleteSocialAccount(selectedCreatorId, accountId);
              }
            }}
          />
        </>
      )}
    </div>
  );
}
