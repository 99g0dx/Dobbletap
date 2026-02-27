import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  CheckCircle2,
  Circle,
  User,
  Share2,
  CreditCard,
  Package,
  ChevronDown,
  ChevronUp,
  X,
} from "lucide-react";
import type { CreatorProfileRow, CreatorSocialRow, CreatorPackageRow } from "./CreatorProfile/types";

interface ProfileData {
  fullName: string;
  brandName: string;
  email: string;
  phone: string;
}

interface BankAccount {
  id: string;
  bankName: string;
  bankCode?: string;
  accountNumber: string;
  accountName: string;
}

interface CreatorSetupGuideProps {
  profile: ProfileData | null;
  creatorProfile: CreatorProfileRow | null;
  creatorSocial: CreatorSocialRow[];
  creatorPackages: CreatorPackageRow[];
  bankAccount: BankAccount | undefined;
  onNavigateToProfile: () => void;
}

interface SetupStep {
  key: string;
  title: string;
  description: string;
  complete: boolean;
  cta: string;
  icon: React.ReactNode;
}

const STORAGE_KEY = "dobbletap_setup_guide_dismissed";
const PROGRESS_KEY = "dobbletap_setup_progress";

function readCachedProgress(): { completedCount: number; allComplete: boolean } | null {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.completedCount === "number") return parsed;
  } catch { /* ignore */ }
  return null;
}

export function CreatorSetupGuide({
  profile,
  creatorProfile,
  creatorSocial,
  creatorPackages,
  bankAccount,
  onNavigateToProfile,
}: CreatorSetupGuideProps) {
  const [dismissed, setDismissed] = useState(
    () => localStorage.getItem(STORAGE_KEY) === "1",
  );
  const [expanded, setExpanded] = useState(true);

  // While data is still loading (all props null/empty), use cached progress
  // to avoid flashing "Complete Your Setup" for users who already finished.
  const dataLoaded =
    profile !== null ||
    creatorProfile !== null ||
    (creatorSocial?.length ?? 0) > 0 ||
    (creatorPackages?.length ?? 0) > 0 ||
    bankAccount !== undefined;

  const steps: SetupStep[] = useMemo(() => {
    const hasProfile =
      !!(profile?.fullName?.trim()) &&
      !!(creatorProfile?.location?.trim()) &&
      (creatorProfile?.niches?.length ?? 0) >= 1;

    const hasSocial = (creatorSocial?.length ?? 0) >= 1;

    const hasPayout = !!(bankAccount?.accountNumber);

    const hasPackage = (creatorPackages?.length ?? 0) >= 1;

    return [
      {
        key: "profile",
        title: "Complete your profile",
        description: "Add your name, location, and content niches so brands can find you",
        complete: hasProfile,
        cta: "Edit Profile",
        icon: <User className="w-4 h-4" />,
      },
      {
        key: "social",
        title: "Connect social accounts",
        description: "Link your Instagram, TikTok, or YouTube — required for contests",
        complete: hasSocial,
        cta: "Add Accounts",
        icon: <Share2 className="w-4 h-4" />,
      },
      {
        key: "payout",
        title: "Set up payouts",
        description: "Add your bank details so you can withdraw earnings",
        complete: hasPayout,
        cta: "Add Bank",
        icon: <CreditCard className="w-4 h-4" />,
      },
      {
        key: "package",
        title: "Add a package",
        description: "Create a service package so brands can see your rates",
        complete: hasPackage,
        cta: "Add Package",
        icon: <Package className="w-4 h-4" />,
      },
    ];
  }, [profile, creatorProfile, creatorSocial, creatorPackages, bankAccount]);

  const realCompletedCount = steps.filter((s) => s.complete).length;
  const realAllComplete = realCompletedCount === steps.length;

  // Cache progress once real data arrives
  useEffect(() => {
    if (dataLoaded) {
      try {
        localStorage.setItem(
          PROGRESS_KEY,
          JSON.stringify({ completedCount: realCompletedCount, allComplete: realAllComplete }),
        );
      } catch { /* ignore */ }
    }
  }, [dataLoaded, realCompletedCount, realAllComplete]);

  // Use cached values while data hasn't loaded yet
  const cached = !dataLoaded ? readCachedProgress() : null;
  const completedCount = cached ? cached.completedCount : realCompletedCount;
  const allComplete = cached ? cached.allComplete : realAllComplete;

  if (dismissed) return null;

  const handleDismiss = () => {
    localStorage.setItem(STORAGE_KEY, "1");
    setDismissed(true);
  };

  // All complete — show brief congratulations
  if (allComplete) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-4 sm:mb-6 lg:mb-8 bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4 sm:p-5"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-500/20 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="text-sm font-semibold text-white">
                You're all set!
              </div>
              <div className="text-xs text-slate-400">
                Your account is fully configured. You're ready to take on campaigns.
              </div>
            </div>
          </div>
          <button
            onClick={handleDismiss}
            className="p-1.5 rounded-lg text-slate-500 hover:text-white hover:bg-white/[0.06] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="mb-4 sm:mb-6 lg:mb-8 bg-[#0D0D0D]/50 border border-white/[0.06] rounded-xl overflow-hidden"
    >
      {/* Header */}
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center justify-between p-4 sm:p-5 text-left"
      >
        <div className="flex items-center gap-3">
          <div className="relative w-10 h-10 flex-shrink-0">
            <svg className="w-10 h-10 -rotate-90" viewBox="0 0 36 36">
              <circle
                cx="18"
                cy="18"
                r="15.5"
                fill="none"
                stroke="rgba(255,255,255,0.06)"
                strokeWidth="3"
              />
              <circle
                cx="18"
                cy="18"
                r="15.5"
                fill="none"
                stroke="#0ea5e9"
                strokeWidth="3"
                strokeDasharray={`${(completedCount / steps.length) * 97.4} 97.4`}
                strokeLinecap="round"
              />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-white">
              {completedCount}/{steps.length}
            </span>
          </div>
          <div>
            <div className="text-sm font-semibold text-white">
              Complete Your Setup
            </div>
            <div className="text-xs text-slate-400">
              {completedCount} of {steps.length} steps done
            </div>
          </div>
        </div>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-slate-500" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-500" />
        )}
      </button>

      {/* Steps */}
      {expanded && (
        <div className="px-4 sm:px-5 pb-4 sm:pb-5 space-y-2">
          {steps.map((step) => (
            <div
              key={step.key}
              className={`flex items-center gap-3 rounded-lg p-3 transition-colors ${
                step.complete
                  ? "bg-white/[0.02]"
                  : "bg-white/[0.04] border border-white/[0.06]"
              }`}
            >
              <div className="flex-shrink-0">
                {step.complete ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                ) : (
                  <Circle className="w-5 h-5 text-slate-600" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div
                  className={`text-sm font-medium ${
                    step.complete ? "text-slate-500 line-through" : "text-white"
                  }`}
                >
                  {step.title}
                </div>
                {!step.complete && (
                  <div className="text-xs text-slate-400 mt-0.5">
                    {step.description}
                  </div>
                )}
              </div>
              {!step.complete && (
                <button
                  onClick={onNavigateToProfile}
                  className="flex-shrink-0 px-3 py-1.5 text-xs font-medium text-[#0ea5e9] border border-[#0ea5e9]/30 rounded-lg hover:bg-[#0ea5e9]/10 transition-colors"
                >
                  {step.cta}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
}
