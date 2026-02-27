import { useState, useRef, useEffect } from "react";
import {
  Camera,
  Copy,
  CheckCircle2,
  Share2,
  User,
  CreditCard,
  Bell,
  Users,
  AlertCircle,
  Lock,
  Eye,
  EyeOff,
  Trash2,
} from "lucide-react";
import { supabase } from "../utils/supabase/client";
import { motion } from "motion/react";
import { BankSelector } from "./BankSelector";
import { formatCurrency, Currency } from "../utils/currency";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "./ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";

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

interface ProfileAccountSectionsProps {
  profile?: ProfileData;
  bankAccount?: BankAccountData;
  draftProfile: ProfileData;
  setDraftProfile: React.Dispatch<React.SetStateAction<ProfileData>>;
  draftBank: {
    bankName: string;
    bankCode?: string;
    accountNumber: string;
    accountName: string;
  };
  setDraftBank: React.Dispatch<
    React.SetStateAction<{
      bankName: string;
      bankCode?: string;
      accountNumber: string;
      accountName: string;
    }>
  >;
  editMode: boolean;
  setEditMode: (v: boolean) => void;
  onSave: () => void | Promise<void>;
  initials: string;
  /** Profile avatar URL (stored in creator_profiles; edit in Account tab) */
  avatarUrl?: string | null;
  /** Upload new avatar; when provided, shows change-photo control */
  onAvatarChange?: (file: File) => void | Promise<void>;
  /** Remove avatar (revert to default); when provided, modal shows remove option */
  onAvatarRemove?: () => void | Promise<void>;
  referralData: {
    referralCode: string;
    totalEarnings: number;
    totalReferred: number;
    referrals: Array<{
      id: string;
      name: string;
      joinedDate: string;
      earnings: number;
      status: string;
    }>;
  };
  copied: "code" | "link" | null;
  onCopyCode: () => void;
  onCopyLink: () => void;
  onShareReferral: () => void;
  isAuthenticated: boolean;
  onRequestAuth: (action: string) => void;
  banks: { name: string; code: string }[];
  banksLoading: boolean;
  currency: Currency;
  /** From Supabase auth user.email_confirmed_at */
  emailVerified?: boolean;
  onResendVerificationEmail?: () => void | Promise<void>;
}

const baseInput =
  "w-full px-3 py-2 bg-white/[0.03] border border-white/[0.06] rounded-lg text-sm text-white disabled:text-slate-400 disabled:cursor-not-allowed focus:border-white/[0.12] focus:outline-none transition-colors placeholder:text-slate-500";
const baseLabel = "block text-xs text-slate-500 mb-2";

export function ProfileAccountSections({
  draftProfile,
  setDraftProfile,
  draftBank,
  setDraftBank,
  editMode,
  setEditMode,
  onSave,
  initials,
  avatarUrl,
  onAvatarChange,
  onAvatarRemove,
  referralData,
  copied,
  onCopyCode,
  onCopyLink,
  onShareReferral,
  isAuthenticated,
  onRequestAuth,
  banks,
  banksLoading,
  currency,
  emailVerified,
  onResendVerificationEmail,
}: ProfileAccountSectionsProps) {
  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
  const referralLink = `${baseUrl}/join/${referralData.referralCode || ""}`;
  const [resendLoading, setResendLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [resolveError, setResolveError] = useState<string | null>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [avatarRemoving, setAvatarRemoving] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  // Auto-resolve account name when bank code + 10-digit account number are present
  useEffect(() => {
    if (!editMode) return;
    const code = draftBank.bankCode?.trim();
    const num = draftBank.accountNumber?.trim();
    if (!code || !num || num.length !== 10) {
      setResolveError(null);
      return;
    }

    let cancelled = false;
    setResolving(true);
    setResolveError(null);

    (async () => {
      try {
        // Force a token refresh so we always send a valid JWT
        let token: string | undefined;
        const { data: { session: refreshed } } = await supabase.auth.refreshSession();
        token = refreshed?.access_token;
        if (!token) {
          // Fallback to cached session if refresh fails (e.g. offline)
          const { data: { session: cached } } = await supabase.auth.getSession();
          token = cached?.access_token;
        }
        if (!token || cancelled) { setResolving(false); return; }
        const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/make-server-8061e72e/banks/resolve?account_number=${encodeURIComponent(num)}&bank_code=${encodeURIComponent(code)}`;
        const res = await fetch(url, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (cancelled) return;
        const json = await res.json().catch(() => null);
        if (cancelled) return;
        if (res.ok && json?.account_name) {
          setDraftBank((b) => ({ ...b, accountName: json.account_name }));
          setResolveError(null);
        } else {
          setResolveError(json?.error ?? "Could not verify account");
        }
      } catch {
        if (!cancelled) setResolveError("Failed to verify account");
      } finally {
        if (!cancelled) setResolving(false);
      }
    })();

    return () => { cancelled = true; };
  }, [editMode, draftBank.bankCode, draftBank.accountNumber, setDraftBank]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-[#0D0D0D]/50 border border-white/[0.06] rounded-xl p-6"
      >
        <div className="flex items-start justify-between mb-6">
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-slate-400" />
            <h2 className="text-base font-semibold text-white">Profile</h2>
          </div>
          {!editMode ? (
            <button
              onClick={() => setEditMode(true)}
              className="px-3 py-1.5 text-sm font-medium bg-white text-black rounded-lg hover:bg-white/90 transition-colors"
            >
              Edit profile
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setEditMode(false)}
                className="px-3 py-1.5 text-sm text-slate-400 hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => void handleSave()}
                disabled={saving}
                className="px-3 py-1.5 bg-white text-black rounded-lg text-sm font-medium hover:bg-white/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {saving ? "Saving…" : "Save changes"}
              </button>
            </div>
          )}
        </div>
        <div className="flex flex-col sm:flex-row sm:items-start gap-4 sm:gap-6">
          <div className="flex flex-row items-center gap-3 sm:flex-col sm:items-start sm:gap-0 flex-shrink-0">
            <div className="relative group">
              {(onAvatarChange != null || onAvatarRemove != null) ? (
                <button
                  type="button"
                  onClick={() => setAvatarModalOpen(true)}
                  disabled={avatarUploading}
                  className="block w-14 h-14 sm:w-20 sm:h-20 rounded-full overflow-hidden border border-white/[0.08] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0ea5e9] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0D0D0D]"
                  title="View profile photo"
                >
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt="Profile"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full rounded-full bg-gradient-to-br from-[#0ea5e9] to-purple-500 flex items-center justify-center text-white text-xl sm:text-2xl font-bold">
                      {initials}
                    </div>
                  )}
                  {avatarUploading && (
                    <div className="absolute inset-0 rounded-full bg-black/50 flex items-center justify-center">
                      <span className="text-xs text-white">…</span>
                    </div>
                  )}
                </button>
              ) : (
                <>
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt="Profile"
                      className="w-14 h-14 sm:w-20 sm:h-20 rounded-full object-cover border border-white/[0.08]"
                    />
                  ) : (
                    <div className="w-14 h-14 sm:w-20 sm:h-20 rounded-full bg-gradient-to-br from-[#0ea5e9] to-purple-500 flex items-center justify-center text-white text-xl sm:text-2xl font-bold">
                      {initials}
                    </div>
                  )}
                </>
              )}
            </div>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file || !onAvatarChange) return;
                setAvatarUploading(true);
                try {
                  await onAvatarChange(file);
                  setAvatarModalOpen(false);
                } finally {
                  setAvatarUploading(false);
                  e.target.value = "";
                }
              }}
            />
            <p className="text-[11px] text-slate-500 sm:mt-1.5 sm:text-center min-w-0">
              {(onAvatarChange != null || onAvatarRemove != null) ? "Tap to view or change" : "Profile photo"}
            </p>
          </div>

          {(onAvatarChange != null || onAvatarRemove != null) && (
            <Dialog open={avatarModalOpen} onOpenChange={setAvatarModalOpen}>
              <DialogContent className="bg-[#0D0D0D] border-white/[0.08] text-white max-w-sm p-4 gap-4 [&_button]:text-slate-300 [&_button:hover]:text-white">
                <DialogHeader className="pb-0">
                  <DialogTitle className="text-white text-base font-semibold">Profile photo</DialogTitle>
                </DialogHeader>
                <div className="flex justify-center py-1">
                  <div className="w-full max-w-[280px] aspect-square rounded-lg overflow-hidden border-2 border-white/[0.12] shadow-xl bg-white/[0.03]">
                    {avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt="Profile"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#0ea5e9] to-purple-500 flex items-center justify-center text-white text-5xl font-bold">
                        {initials}
                      </div>
                    )}
                  </div>
                </div>
                <DialogFooter className="flex flex-row flex-wrap gap-2 pt-2 sm:justify-end">
                  {onAvatarChange && (
                    <button
                      type="button"
                      onClick={() => avatarInputRef.current?.click()}
                      disabled={avatarUploading}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#0ea5e9] text-white text-sm font-medium hover:bg-[#0ea5e9]/90 disabled:opacity-50 transition-colors"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      {avatarUrl ? "Change photo" : "Upload photo"}
                    </button>
                  )}
                  {onAvatarRemove && avatarUrl && (
                    <button
                      type="button"
                      onClick={async () => {
                        setAvatarRemoving(true);
                        try {
                          await onAvatarRemove();
                          setAvatarModalOpen(false);
                        } finally {
                          setAvatarRemoving(false);
                        }
                      }}
                      disabled={avatarRemoving}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-red-500/20 text-red-300 border border-red-500/30 text-sm font-medium hover:bg-red-500/30 hover:text-red-200 disabled:opacity-50 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {avatarRemoving ? "Removing…" : "Remove photo"}
                    </button>
                  )}
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
          <div className="flex-1 min-w-0 w-full space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={baseLabel}>Full name</label>
                <input
                  type="text"
                  value={draftProfile.fullName}
                  onChange={(e) =>
                    setDraftProfile((p) => ({ ...p, fullName: e.target.value }))
                  }
                  disabled={!editMode}
                  className={baseInput}
                  placeholder="Your legal or account name"
                />
              </div>
              <div>
                <label className={baseLabel}>
                  Display name
                </label>
                <input
                  type="text"
                  value={draftProfile.brandName}
                  onChange={(e) =>
                    setDraftProfile((p) => ({ ...p, brandName: e.target.value }))
                  }
                  disabled={!editMode}
                  className={baseInput}
                  placeholder="Name shown on your profile"
                />
              </div>
              <div>
                <label className={baseLabel}>Email</label>
                <input
                  type="email"
                  value={draftProfile.email}
                  onChange={(e) =>
                    setDraftProfile((p) => ({ ...p, email: e.target.value }))
                  }
                  disabled={!editMode}
                  className={baseInput}
                />
                {typeof emailVerified === "boolean" && (
                  <div className="mt-2 flex items-center gap-2 flex-wrap">
                    {emailVerified ? (
                      <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Email verified
                      </span>
                    ) : (
                      <>
                        <span className="inline-flex items-center gap-1.5 text-xs text-amber-400">
                          <AlertCircle className="w-3.5 h-3.5" />
                          Unverified
                        </span>
                        {onResendVerificationEmail && (
                          <button
                            type="button"
                            disabled={resendLoading}
                            onClick={async () => {
                              setResendLoading(true);
                              try {
                                await onResendVerificationEmail();
                              } finally {
                                setResendLoading(false);
                              }
                            }}
                            className="text-xs text-[#0ea5e9] hover:underline disabled:opacity-50"
                          >
                            {resendLoading ? "Sending…" : "Resend verification email"}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
              <div>
                <label className={baseLabel}>Phone</label>
                <input
                  type="tel"
                  value={draftProfile.phone}
                  onChange={(e) =>
                    setDraftProfile((p) => ({ ...p, phone: e.target.value }))
                  }
                  disabled={!editMode}
                  className={baseInput}
                  placeholder="Optional"
                />
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="bg-[#0D0D0D]/50 border border-white/[0.06] rounded-xl p-6"
      >
        <div className="flex items-center gap-2 mb-4">
          <CreditCard className="w-4 h-4 text-slate-400" />
          <h2 className="text-base font-semibold text-white">Bank Details</h2>
        </div>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs text-slate-500 mb-2">Bank</label>
              <BankSelector
                banks={banks}
                loading={banksLoading}
                value={
                  draftBank.bankName && draftBank.bankCode
                    ? {
                        bankName: draftBank.bankName,
                        bankCode: draftBank.bankCode,
                      }
                    : null
                }
                onChange={(v) =>
                  setDraftBank((b) => ({
                    ...b,
                    bankName: v.bankName,
                    bankCode: v.bankCode,
                  }))
                }
                disabled={!editMode}
                placeholder="Select bank…"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-500 mb-2">
                Account Number
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={10}
                value={draftBank.accountNumber}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, "").slice(0, 10);
                  setDraftBank((b) => ({ ...b, accountNumber: val }));
                }}
                disabled={!editMode}
                className="w-full px-3 py-2 bg-white/[0.03] border border-white/[0.06] rounded-lg text-sm text-white placeholder:text-slate-600 focus:border-white/[0.12] focus:outline-none transition-colors"
                placeholder="10-digit account number"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-2">
                Account Name
                {resolving && (
                  <span className="ml-2 text-[#0ea5e9] animate-pulse">Verifying…</span>
                )}
              </label>
              <input
                type="text"
                value={draftBank.accountName}
                readOnly
                disabled
                className={`w-full px-3 py-2 bg-white/[0.03] border rounded-lg text-sm placeholder:text-slate-600 focus:outline-none transition-colors ${
                  resolveError
                    ? "border-red-500/40 text-red-300"
                    : draftBank.accountName && editMode
                      ? "border-emerald-500/30 text-emerald-300"
                      : "border-white/[0.06] text-white"
                } disabled:cursor-not-allowed`}
                placeholder={editMode ? "Auto-filled from bank" : ""}
              />
              {resolveError && (
                <p className="text-red-400 text-xs mt-1">{resolveError}</p>
              )}
            </div>
          </div>
          <p className="text-xs text-slate-500 mt-4 pt-4 border-t border-white/[0.06]">
            Withdrawals will be sent to this account. Edit above and use <strong className="text-slate-400">Save changes</strong> at the top to update.
          </p>
        </div>
      </motion.div>

      <ChangePasswordSection />

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="bg-[#0D0D0D]/50 border border-white/[0.06] rounded-xl p-4 sm:p-6"
      >
        <div className="flex items-center gap-2 mb-2 sm:mb-4">
          <Users className="w-4 h-4 text-slate-400 shrink-0" />
          <h2 className="text-base font-semibold text-white">
            Referral Program
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-slate-500 mb-3 sm:mb-4">
          Share your link or code. You earn 2% of referrals’ payments for 6 months.
        </p>
        <div className="space-y-3 sm:space-y-4 mb-4 sm:mb-6">
          <div className="flex flex-col gap-3">
            <div className="min-w-0">
              <label className="text-xs text-slate-500 mb-1.5 block">Your referral link</label>
              <div className="font-mono text-xs sm:text-sm text-white truncate bg-white/[0.04] rounded-lg px-3 sm:px-4 py-2.5 sm:py-3 border border-white/[0.06]" title={referralLink}>
                {referralLink || "—"}
              </div>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white text-black rounded-lg text-sm font-semibold hover:bg-white/90 transition-colors"
                >
                  <Share2 className="w-4 h-4 shrink-0" />
                  Share
                  {copied ? (
                    <span className="text-xs font-medium opacity-80">· Copied!</span>
                  ) : null}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                className="w-56 bg-[#0D0D0D] border-white/[0.08] text-white"
              >
                <DropdownMenuItem
                  onClick={() => onCopyLink()}
                  className="focus:bg-white/[0.08] focus:text-white cursor-pointer"
                >
                  <Copy className="w-4 h-4 shrink-0" />
                  Copy link
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => onCopyCode()}
                  className="focus:bg-white/[0.08] focus:text-white cursor-pointer"
                >
                  <Copy className="w-4 h-4 shrink-0" />
                  Copy code
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => onShareReferral()}
                  className="focus:bg-white/[0.08] focus:text-white cursor-pointer"
                >
                  <Share2 className="w-4 h-4 shrink-0" />
                  Share via…
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 mb-4 sm:mb-6">
          <div className="bg-white/[0.03] rounded-lg p-3 sm:p-4 min-w-0">
            <div className="text-xs text-slate-500 mb-0.5 sm:mb-1">Referral earnings</div>
            <div className="text-lg sm:text-xl font-bold text-purple-400 truncate">
              {formatCurrency(referralData.totalEarnings, currency)}
            </div>
          </div>
          <div className="bg-white/[0.03] rounded-lg p-3 sm:p-4 min-w-0">
            <div className="text-xs text-slate-500 mb-0.5 sm:mb-1">People referred</div>
            <div className="text-lg sm:text-xl font-bold text-white">
              {referralData.totalReferred}
            </div>
          </div>
        </div>
        <div className="pt-3 sm:pt-4 border-t border-white/[0.06]">
          <h3 className="text-sm font-medium text-white mb-2 sm:mb-3">Referral history</h3>
          {referralData.referrals.length === 0 ? (
            <div className="py-4 sm:py-6 text-center rounded-lg bg-white/[0.02] border border-white/[0.04]">
              <p className="text-sm text-slate-500 mb-1">No referrals yet</p>
              <p className="text-xs text-slate-600">
                Share your link or code to get started.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {referralData.referrals.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 py-2.5 px-3 bg-white/[0.02] rounded-lg hover:bg-white/[0.04] transition-colors min-w-0"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white truncate">
                      {r.name}
                    </div>
                    <div className="text-xs text-slate-500">
                      Joined {r.joinedDate}{" "}
                      {r.status === "active" && (
                        <span className="ml-1 sm:ml-2 text-emerald-500">Active</span>
                      )}
                    </div>
                  </div>
                  <div className="text-sm font-semibold text-purple-400 shrink-0">
                    +{formatCurrency(r.earnings, currency)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="bg-[#0D0D0D]/50 border border-white/[0.06] rounded-xl p-6"
      >
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-slate-400" />
            <h2 className="text-base font-semibold text-white">Notifications</h2>
          </div>
          <span className="text-xs text-slate-500 bg-white/[0.04] px-2 py-1 rounded">Coming soon</span>
        </div>
        <div className="space-y-3">
          <div className="flex items-center justify-between py-2">
            <div>
              <div className="text-sm text-white mb-0.5">WhatsApp</div>
              <div className="text-xs text-slate-500">
                Primary notification channel
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" className="sr-only peer" defaultChecked />
              <div className="w-11 h-6 bg-white/[0.06] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500" />
            </label>
          </div>
          <div className="flex items-center justify-between py-2">
            <div>
              <div className="text-sm text-white mb-0.5">Email</div>
              <div className="text-xs text-slate-500">
                Campaign updates and receipts
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" className="sr-only peer" defaultChecked />
              <div className="w-11 h-6 bg-white/[0.06] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500" />
            </label>
          </div>
          <div className="flex items-center justify-between py-2">
            <div>
              <div className="text-sm text-white mb-0.5">SMS</div>
              <div className="text-xs text-slate-500">
                Urgent notifications only
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" className="sr-only peer" />
              <div className="w-11 h-6 bg-white/[0.06] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500" />
            </label>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

function ChangePasswordSection() {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [pwStatus, setPwStatus] = useState<"idle" | "saving" | "success" | "error">("idle");
  const [pwError, setPwError] = useState("");
  const [errors, setErrors] = useState<{ newPassword?: string; confirmPassword?: string }>({});

  const validate = () => {
    const e: typeof errors = {};
    if (!newPassword) e.newPassword = "Password is required";
    else if (newPassword.length < 8) e.newPassword = "Must be at least 8 characters";
    if (!confirmPassword) e.confirmPassword = "Please confirm your password";
    else if (newPassword !== confirmPassword) e.confirmPassword = "Passwords do not match";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setPwStatus("saving");
    setPwError("");
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      setPwStatus("error");
      setPwError(error.message);
    } else {
      setPwStatus("success");
      setNewPassword("");
      setConfirmPassword("");
      setErrors({});
      setTimeout(() => setPwStatus("idle"), 4000);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.15 }}
      className="bg-[#0D0D0D]/50 border border-white/[0.06] rounded-xl p-6"
    >
      <div className="flex items-center gap-2 mb-5">
        <Lock className="w-4 h-4 text-slate-400" />
        <h2 className="text-base font-semibold text-white">Password</h2>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={baseLabel}>New password</label>
          <div className="relative">
            <input
              type={showNew ? "text" : "password"}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className={`${baseInput} pr-10`}
              placeholder="Min. 8 characters"
              disabled={pwStatus === "saving"}
            />
            <button
              type="button"
              onClick={() => setShowNew((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors"
            >
              {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          {errors.newPassword && (
            <p className="text-red-400 text-xs mt-1">{errors.newPassword}</p>
          )}
        </div>

        <div>
          <label className={baseLabel}>Confirm new password</label>
          <div className="relative">
            <input
              type={showConfirm ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={`${baseInput} pr-10`}
              placeholder="Re-enter your password"
              disabled={pwStatus === "saving"}
            />
            <button
              type="button"
              onClick={() => setShowConfirm((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors"
            >
              {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          {errors.confirmPassword && (
            <p className="text-red-400 text-xs mt-1">{errors.confirmPassword}</p>
          )}
        </div>

        {pwStatus === "success" && (
          <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-sm">
            <CheckCircle2 size={15} />
            <span>Password updated successfully</span>
          </div>
        )}

        {pwStatus === "error" && pwError && (
          <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-300 text-sm">
            <AlertCircle size={15} />
            <span>{pwError}</span>
          </div>
        )}

        <div className="pt-1">
          <button
            type="submit"
            disabled={!newPassword || !confirmPassword || pwStatus === "saving"}
            className="px-4 py-2 bg-white text-black rounded-lg text-sm font-medium hover:bg-white/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {pwStatus === "saving" ? "Updating…" : "Update Password"}
          </button>
        </div>
      </form>
    </motion.div>
  );
}
