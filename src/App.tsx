import {
  Suspense,
  lazy,
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Session } from "@supabase/supabase-js";
import type { TabType as CampaignTabType } from "./components/Campaigns";
import { MobileBottomNav } from "./components/MobileBottomNav";
import { Menu, AlertCircle, Loader2, RefreshCw, Bell } from "lucide-react";
import logo from "figma:asset/fcad7446971be733d3427a6b22f8f64253529daf.png";
import { type Currency, CURRENCIES } from "./utils/currency";
import { supabase } from "./utils/supabase/client";
import type {
  CreatorProfileRow,
  CreatorSocialRow,
  CreatorPackageRow,
} from "./components/CreatorProfile/types";
import {
  getStoredReferralCode,
  clearStoredReferralCode,
  storeReferralCode,
} from "./components/JoinPage";
import { Skeleton } from "./components/ui/skeleton";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { Toaster } from "./components/ui/sonner";
import { toast } from "sonner";
import { useVerificationStatus } from "./hooks/use-verification-status";
import { debugRenderEvent, useRenderDebug } from "./utils/render-debug";
import {
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import { UnreadDot } from "./components/UnreadDot";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "./components/ui/popover";
import {
  type Screen,
  type AccountType,
  type AccountData,
  type SocialProfile,
  type PayoutData,
  type Campaign,
  type Creator,
  type CampaignType,
  type VerificationUpdate,
  screenToPath,
  pathToScreen,
} from "./app-types";

const loadSignupAccountPage = () => import("./components/SignupAccountPage");
const SignupAccountPage = lazy(() =>
  loadSignupAccountPage().then((m) => ({ default: m.SignupAccountPage })),
);
const loadSignupSocialPage = () => import("./components/SignupSocialPage");
const SignupSocialPage = lazy(() =>
  loadSignupSocialPage().then((m) => ({ default: m.SignupSocialPage })),
);
const loadSignupPayoutPage = () => import("./components/SignupPayoutPage");
const SignupPayoutPage = lazy(() =>
  loadSignupPayoutPage().then((m) => ({ default: m.SignupPayoutPage })),
);
const loadSignupSuccessPage = () => import("./components/SignupSuccessPage");
const SignupSuccessPage = lazy(() =>
  loadSignupSuccessPage().then((m) => ({ default: m.SignupSuccessPage })),
);
const loadLoginPage = () => import("./components/LoginPage");
const LoginPage = lazy(() =>
  loadLoginPage().then((m) => ({ default: m.LoginPage })),
);
const loadResetPasswordPage = () => import("./components/ResetPasswordPage");
const ResetPasswordPage = lazy(() =>
  loadResetPasswordPage().then((m) => ({ default: m.ResetPasswordPage })),
);
const loadHome = () => import("./components/Home");
const Home = lazy(() => loadHome().then((m) => ({ default: m.Home })));
const loadCampaigns = () => import("./components/Campaigns");
const Campaigns = lazy(() =>
  loadCampaigns().then((m) => ({ default: m.Campaigns })),
);
const loadWallet = () => import("./components/Wallet");
const Wallet = lazy(() => loadWallet().then((m) => ({ default: m.Wallet })));
const loadProfile = () => import("./components/Profile");
const Profile = lazy(() =>
  loadProfile().then((m) => ({ default: m.Profile })),
);
const loadInsights = () => import("./components/Insights");
const Insights = lazy(() =>
  loadInsights().then((m) => ({ default: m.Insights })),
);
const loadCampaignDetail = () => import("./components/CampaignDetail");
const CampaignDetail = lazy(() =>
  loadCampaignDetail().then((m) => ({ default: m.CampaignDetail })),
);
const loadCreatorRequestsList = () => import("./app/components/creator-requests-list");
const CreatorRequestsList = lazy(() =>
  loadCreatorRequestsList().then((m) => ({ default: m.CreatorRequestsList })),
);
const loadAdminLayout = () => import("./components/Admin/AdminLayout");
const AdminLayout = lazy(() =>
  loadAdminLayout().then((m) => ({ default: m.AdminLayout })),
);
const loadAdminDashboard = () => import("./components/Admin/AdminDashboard");
const AdminDashboard = lazy(() =>
  loadAdminDashboard().then((m) => ({ default: m.AdminDashboard })),
);
const loadAdminUsers = () => import("./components/Admin/AdminUsers");
const AdminUsers = lazy(() =>
  loadAdminUsers().then((m) => ({ default: m.AdminUsers })),
);
const loadAdminReferrals = () => import("./components/Admin/AdminReferrals");
const AdminReferrals = lazy(() =>
  loadAdminReferrals().then((m) => ({ default: m.AdminReferrals })),
);
const loadAdminWithdrawals = () => import("./components/Admin/AdminWithdrawals");
const AdminWithdrawals = lazy(() =>
  loadAdminWithdrawals().then((m) => ({ default: m.AdminWithdrawals })),
);
const loadAdminAnalytics = () => import("./components/Admin/AdminAnalytics");
const AdminAnalytics = lazy(() =>
  loadAdminAnalytics().then((m) => ({ default: m.AdminAnalytics })),
);
const loadAdminSettings = () => import("./components/Admin/AdminSettings");
const AdminSettings = lazy(() =>
  loadAdminSettings().then((m) => ({ default: m.AdminSettings })),
);
const loadAdminCampaignsPage = () => import("./components/Admin/AdminCampaignsPage");
const AdminCampaignsPage = lazy(() =>
  loadAdminCampaignsPage().then((m) => ({ default: m.AdminCampaignsPage })),
);
const loadExecuteFromDTTracker = () => import("./components/ExecuteFromDTTracker");
const ExecuteFromDTTracker = lazy(() =>
  loadExecuteFromDTTracker().then((m) => ({
    default: m.ExecuteFromDTTracker,
  })),
);
const loadHeroPage = () => import("./components/HeroPage");
const HeroPage = lazy(() =>
  loadHeroPage().then((m) => ({ default: m.HeroPage })),
);
const loadCommunityJoin = () => import("./components/CommunityJoin");
const CommunityJoin = lazy(() =>
  loadCommunityJoin().then((m) => ({ default: m.CommunityJoin })),
);
const loadMobileNav = () => import("./components/MobileNav");
const MobileNav = lazy(() =>
  loadMobileNav().then((m) => ({ default: m.MobileNav })),
);
const loadActivityFeed = () => import("./components/ActivityFeed");
const ActivityFeed = lazy(() =>
  loadActivityFeed().then((m) => ({ default: m.ActivityFeed })),
);

const CREATOR_SNAPSHOT_VERSION = 1;
const CREATOR_SNAPSHOT_TTL_MS = 2 * 60 * 1000;

const creatorSnapshotKey = (userId: string) =>
  `dt:creator-snapshot:v${CREATOR_SNAPSHOT_VERSION}:${userId}`;

const scheduleDeferred = (task: () => void, delayMs = 400) => {
  if (typeof window === "undefined") return () => {};
  const timer = window.setTimeout(task, delayMs);
  return () => window.clearTimeout(timer);
};

const ACTIVITY_READ_KEY = "activity_last_read";
const ACTIVITY_CLEARED_KEY = "activity_cleared_at";

const clearAllActivities = (userId: string) => {
  try {
    const now = new Date().toISOString();
    localStorage.setItem(`${ACTIVITY_CLEARED_KEY}_${userId}`, now);
    localStorage.setItem(`${ACTIVITY_READ_KEY}_${userId}`, now);
    window.dispatchEvent(
      new StorageEvent("storage", { key: `${ACTIVITY_CLEARED_KEY}_${userId}` }),
    );
    window.dispatchEvent(
      new StorageEvent("storage", { key: `${ACTIVITY_READ_KEY}_${userId}` }),
    );
  } catch {
    /* ignore */
  }
};

const canPrefetchBundles = () => {
  if (typeof navigator === "undefined") return true;
  const connection = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  ).connection;
  if (!connection) return true;
  if (connection.saveData) return false;
  return (
    connection.effectiveType !== "slow-2g" &&
    connection.effectiveType !== "2g"
  );
};

const logDevWarning = (...args: unknown[]) => {
  if (import.meta.env.DEV) console.warn(...args);
};

const logDevError = (...args: unknown[]) => {
  if (import.meta.env.DEV) console.error(...args);
};

type WalletBalance = {
  available: number;
  pending: number;
  locked: number;
  lifetime: number;
};
type WalletTx = {
  id: string;
  type: string;
  amount: number;
  status: string;
  campaign?: string;
  date: string;
};
type BankAccount = {
  id: string;
  bankName: string;
  bankCode?: string;
  accountNumber: string;
  accountName: string;
};
type ProfileData = {
  fullName: string;
  brandName: string;
  email: string;
  phone: string;
};

type ReferralData = {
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

type TierProgressData = {
  tier: string;
  completed_count: number;
  next_tier: string | null;
  completions_needed_for_next: number;
};

type CreatorSnapshot = {
  cachedAt: number;
  campaigns: Campaign[];
  walletBalance: WalletBalance;
  transactions: WalletTx[];
  hasMoreTransactions: boolean;
  bankAccount?: BankAccount;
  profile: ProfileData | null;
  referralData: ReferralData;
  creatorProfile: CreatorProfileRow | null;
  creatorSocial: CreatorSocialRow[];
  creatorPackages: CreatorPackageRow[];
  creatorTier: string | null;
  tierProgress: TierProgressData | null;
  creatorRequestPendingCount: number;
  role: "creator" | "admin" | null;
  withdrawalModeManual: boolean;
  minWithdrawalAmount: number;
};

const readCreatorSnapshot = (userId: string): CreatorSnapshot | null => {
  if (typeof window === "undefined") return null;
  const key = creatorSnapshotKey(userId);
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CreatorSnapshot;
    if (!parsed || typeof parsed.cachedAt !== "number") {
      window.localStorage.removeItem(key);
      return null;
    }
    if (Date.now() - parsed.cachedAt > CREATOR_SNAPSHOT_TTL_MS) {
      window.localStorage.removeItem(key);
      return null;
    }
    return parsed;
  } catch {
    window.localStorage.removeItem(key);
    return null;
  }
};

const writeCreatorSnapshot = (userId: string, snapshot: CreatorSnapshot) => {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(creatorSnapshotKey(userId), JSON.stringify(snapshot));
  } catch {
    // Best-effort cache only.
  }
};

const clearCreatorSnapshot = (userId: string) => {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(creatorSnapshotKey(userId));
};

function FullScreenLoader({ label = "Loading..." }: { label?: string }) {
  return (
    <div className="min-h-screen bg-[#0A0A0A] flex items-center justify-center">
      <div className="inline-flex items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-sm text-slate-300">
        <Loader2 className="h-4 w-4 animate-spin text-[#38bdf8]" />
        <span>{label}</span>
      </div>
    </div>
  );
}

function SectionFallback() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 text-xs text-slate-400">
        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#38bdf8]" />
        Preparing your workspace...
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Skeleton className="h-28 bg-white/[0.06] rounded-xl" />
        <Skeleton className="h-28 bg-white/[0.06] rounded-xl" />
        <Skeleton className="h-28 bg-white/[0.06] rounded-xl" />
      </div>
      <div className="space-y-3">
        <Skeleton className="h-4 w-40 bg-white/[0.06] rounded" />
        <Skeleton className="h-24 bg-white/[0.06] rounded-xl" />
      </div>
    </div>
  );
}

function RoleResolutionError({
  message,
  onRetry,
}: {
  message?: string;
  onRetry: () => void;
}) {
  return (
    <div className="min-h-screen bg-[#0A0A0A] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-white/[0.08] bg-white/[0.03] p-6">
        <h1 className="text-base font-semibold text-white">Access check failed</h1>
        <p className="mt-2 text-sm text-slate-300">
          {message || "We could not load your workspace access. Please retry."}
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-black hover:bg-white/90 transition-colors"
        >
          Retry
        </button>
      </div>
    </div>
  );
}

function JoinRedirect() {
  const { code } = useParams<{ code: string }>();
  if (code) storeReferralCode(decodeURIComponent(code));
  return <Navigate to="/signup" replace />;
}

type AdminRouteGuardProps = {
  pathname: string;
  sessionLoading: boolean;
  isAuthenticated: boolean;
  roleLoading: boolean;
  roleError: string | null;
  role: "creator" | "admin" | null;
  allowAdminAccess: boolean;
  onRetryRoleResolve: () => void;
  children: ReactNode;
};

function AdminRouteGuard({
  pathname,
  sessionLoading,
  isAuthenticated,
  roleLoading,
  roleError,
  role,
  allowAdminAccess,
  onRetryRoleResolve,
  children,
}: AdminRouteGuardProps) {
  useRenderDebug("AdminView", {
    pathname,
    sessionLoading,
    isAuthenticated,
    roleLoading,
    roleError,
    role,
    allowAdminAccess,
  });

  useEffect(() => {
    debugRenderEvent("AdminView mounted");
    return () => debugRenderEvent("AdminView unmounted");
  }, []);

  if (sessionLoading) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (roleLoading) return <FullScreenLoader label="Loading admin console..." />;
  if (roleError)
    return <RoleResolutionError message={roleError} onRetry={onRetryRoleResolve} />;
  if (!allowAdminAccess) return <Navigate to="/app" replace />;

  return <>{children}</>;
}

type CreatorRouteGuardProps = {
  sessionLoading: boolean;
  isAuthenticated: boolean;
  roleLoading: boolean;
  roleError: string | null;
  role: "creator" | "admin" | null;
  onRetryRoleResolve: () => void;
  accountType: AccountType;
  currentScreen: Screen;
  setCurrentScreen: (screen: Screen) => void;
  dataLoading: boolean;
  dataError: string | null;
  campaignsCount: number;
  refreshSeq: number;
  children: ReactNode;
};

function CreatorRouteGuard({
  sessionLoading,
  isAuthenticated,
  roleLoading,
  roleError,
  role,
  onRetryRoleResolve,
  accountType,
  currentScreen,
  setCurrentScreen,
  dataLoading,
  dataError,
  campaignsCount,
  refreshSeq,
  children,
}: CreatorRouteGuardProps) {
  const navigate = useNavigate();
  const location = useLocation();

  useRenderDebug("CreatorView", {
    pathname: location.pathname,
    currentScreen,
    sessionLoading,
    isAuthenticated,
    roleLoading,
    roleError,
    role,
    dataLoading,
    dataError,
    campaignsCount,
    refreshSeq,
  });

  useEffect(() => {
    debugRenderEvent("CreatorView mounted");
    return () => debugRenderEvent("CreatorView unmounted");
  }, []);

  // Sync URL to state: pathname -> currentScreen; redirect /app to home path.
  useEffect(() => {
    if (!isAuthenticated) return;
    const pathname = location.pathname;
    if (pathname === "/app" || pathname === "/app/") {
      navigate(screenToPath("home", accountType), { replace: true });
      return;
    }
    const screen = pathToScreen(pathname, accountType);
    if (
      screen &&
      screen !== "campaign-detail" &&
      currentScreen !== "campaign-detail"
    ) {
      setCurrentScreen(screen);
    }
  }, [
    accountType,
    currentScreen,
    isAuthenticated,
    location.pathname,
    navigate,
    setCurrentScreen,
  ]);

  if (sessionLoading) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (roleLoading) return <FullScreenLoader label="Loading your workspace..." />;
  if (roleError)
    return <RoleResolutionError message={roleError} onRetry={onRetryRoleResolve} />;
  // Allow admin users to view creator app when they navigate to /app (e.g. via "Creator App" in sidebar).

  return <>{children}</>;
}

export default function App() {
  // Auth state (Supabase session-driven)
  const [session, setSession] = useState<Session | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const navigate = useNavigate();
  const location = useLocation();
  const [signupStep, setSignupStep] = useState<1 | 2 | 3 | 4>(1);
  const [accountData, setAccountData] = useState<AccountData | null>(null);
  const [socialProfiles, setSocialProfiles] = useState<SocialProfile[]>([]);
  const [payoutData, setPayoutData] = useState<PayoutData | null>(null);

  // App state — initialise from the current URL so a page reload stays on the same screen
  const [currentScreen, setCurrentScreen] = useState<Screen>(() => {
    if (typeof window === "undefined") return "home";
    return pathToScreen(window.location.pathname) ?? "home";
  });
  const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(
    null,
  );
  const [campaignInitialTab, setCampaignInitialTab] = useState<CampaignTabType | undefined>(undefined);
  const accountType: AccountType = "creator";
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [hasLoadedMobileNav, setHasLoadedMobileNav] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [creatorRequestPendingCount, setCreatorRequestPendingCount] =
    useState(0);
  const [currency, setCurrency] = useState<Currency>(() => {
    if (typeof window === "undefined") return "NGN";
    const stored = window.localStorage.getItem("dt_preferred_currency");
    if (stored && stored in CURRENCIES) return stored as Currency;
    return "NGN";
  });
  const [role, setRole] = useState<"creator" | "admin" | null>(null);
  const [roleLoading, setRoleLoading] = useState(true);
  const [roleError, setRoleError] = useState<string | null>(null);
  const [roleRefreshSeq, setRoleRefreshSeq] = useState(0);

  const handleCurrencyChange = (nextCurrency: Currency) => {
    setCurrency(nextCurrency);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("dt_preferred_currency", nextCurrency);
    }
  };

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [walletBalance, setWalletBalance] = useState<WalletBalance>({
    available: 0,
    pending: 0,
    locked: 0,
    lifetime: 0,
  });
  const [transactions, setTransactions] = useState<WalletTx[]>([]);
  const [hasMoreTransactions, setHasMoreTransactions] = useState(false);
  const walletIdRef = useRef<string | null>(null);
  const [bankAccount, setBankAccount] = useState<BankAccount | undefined>(
    undefined,
  );
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [refreshSeq, setRefreshSeq] = useState(0);
  const [dataLoading, setDataLoading] = useState(false);
  const initialLoadDone = useRef(false);
  const hydratedFromSnapshotRef = useRef(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const ensureReferralAttemptedRef = useRef(false);
  const [referralData, setReferralData] = useState<ReferralData>({
    referralCode: "",
    totalEarnings: 0,
    totalReferred: 0,
    referrals: [],
  });
  const [creatorProfile, setCreatorProfile] =
    useState<CreatorProfileRow | null>(null);
  const [creatorSocial, setCreatorSocial] = useState<CreatorSocialRow[]>([]);
  const [creatorPackages, setCreatorPackages] = useState<CreatorPackageRow[]>(
    [],
  );
  const [creatorTier, setCreatorTier] = useState<string | null>(null);
  const [tierProgress, setTierProgress] = useState<TierProgressData | null>(null);
  const forceLogoutVersionRef = useRef(0);
  const signingOutRef = useRef(false);
  const [withdrawalModeManual, setWithdrawalModeManual] = useState(true);
  const [minWithdrawalAmount, setMinWithdrawalAmount] = useState<number>(5000);
  const isAuthenticated = !!session;
  const hasAdminPrivileges = role === "admin";
  const isRoleResolved =
    !isAuthenticated || (role !== null && !roleLoading && !roleError);
  const canAccessAdminView = hasAdminPrivileges;
  const authenticatedHomePath = hasAdminPrivileges ? "/admin" : "/app";
  const activeUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    const nextUserId = session?.user?.id ?? null;
    if (activeUserIdRef.current === nextUserId) return;
    activeUserIdRef.current = nextUserId;

    initialLoadDone.current = false;
    hydratedFromSnapshotRef.current = false;
    walletIdRef.current = null;
    setDataError(null);
    setCampaigns([]);
    setWalletBalance({
      available: 0,
      pending: 0,
      locked: 0,
      lifetime: 0,
    });
    setTransactions([]);
    setHasMoreTransactions(false);
    setBankAccount(undefined);
    setProfile(null);
    setReferralData({
      referralCode: "",
      totalEarnings: 0,
      totalReferred: 0,
      referrals: [],
    });
    setCreatorProfile(null);
    setCreatorSocial([]);
    setCreatorPackages([]);
    setCreatorRequestPendingCount(0);
    setCreatorTier(null);
    setTierProgress(null);
    setRoleError(null);
  }, [session?.user?.id]);

  useRenderDebug("App", {
    sessionUserId: session?.user?.id ?? null,
    sessionLoading,
    role,
    roleLoading,
    roleError,
    currentScreen,
    refreshSeq,
    dataLoading,
    campaignsCount: campaigns.length,
    transactionsCount: transactions.length,
    creatorSocialCount: creatorSocial.length,
    creatorPackagesCount: creatorPackages.length,
    hasProfile: !!profile,
    hasBankAccount: !!bankAccount,
    selectedCampaignId: selectedCampaign?.id ?? null,
    pathname: typeof window !== "undefined" ? window.location.pathname : "",
  });

  useEffect(() => {
    if (!isMobileNavOpen) return;
    setHasLoadedMobileNav(true);
  }, [isMobileNavOpen]);

  const handleSwitchToAdminView = useCallback(() => {
    navigate("/admin");
  }, [navigate]);

  const handleRetryRoleResolve = useCallback(() => {
    setRoleRefreshSeq((n) => n + 1);
  }, []);

  // Derive role from session JWT — called in the same batch as setSession
  // so role + session are always consistent with zero render gap.
  const applySession = useCallback((s: Session | null) => {
    // Clear the signing-out guard when a real session arrives (new login)
    if (s?.user) signingOutRef.current = false;
    setSession(s);
    if (s?.user) {
      const metaRole = (s.user.user_metadata as { role?: string })?.role;
      const isAdmin =
        metaRole === "admin" ||
        s.user.email === "solomonidrissu@gmail.com";
      setRole(isAdmin ? "admin" : "creator");
      setRoleLoading(false);
      setRoleError(null);
    } else {
      setRole(null);
      setRoleLoading(false);
      setRoleError(null);
    }
  }, []);

  useEffect(() => {
    let initialSessionHandled = false;
    supabase.auth.getSession().then(({ data }) => {
      initialSessionHandled = true;
      applySession(data.session);
      setSessionLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange(
      (event, newSession) => {
        // After explicit sign-out, ignore any stale session events
        // until the next real sign-in.
        if (signingOutRef.current) {
          if (event === "SIGNED_OUT") {
            // Expected — sign-out confirmed. Keep the flag on so
            // no TOKEN_REFRESHED / SIGNED_IN sneaks through.
            return;
          }
          if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") {
            // Stale event from the old session — ignore it
            return;
          }
          // INITIAL_SESSION after remount means fresh page load — allow it
          if (event === "INITIAL_SESSION") {
            signingOutRef.current = false;
          }
        }
        if (event === "INITIAL_SESSION" && initialSessionHandled) return;
        if (event === "INITIAL_SESSION") {
          initialSessionHandled = true;
          applySession(newSession);
          setSessionLoading(false);
          return;
        }
        applySession(newSession);
        if (event === "PASSWORD_RECOVERY") {
          navigate("/reset-password");
        }
      },
    );
    return () => sub.subscription.unsubscribe();
  }, [navigate, applySession]);

  // Background verify role against DB (handles role changes not yet in JWT)
  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId) return;
    let cancelled = false;
    void (async () => {
      try {
        const { data: profileRow, error } = await supabase
          .from("profiles")
          .select("role")
          .eq("user_id", userId)
          .maybeSingle();
        if (cancelled || error) return;
        const isAdmin =
          String(profileRow?.role ?? "").toLowerCase() === "admin" ||
          session?.user?.email === "solomonidrissu@gmail.com";
        const dbRole = isAdmin ? "admin" : "creator";
        setRole((current) => current !== dbRole ? dbRole : current);
      } catch {
        // silent — metadata role is good enough
      }
    })();
    return () => { cancelled = true; };
  }, [session?.user?.id, session?.user?.email, roleRefreshSeq]);

  // Redirect from /join/:code stores code and sends ?signup=1
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("signup") === "1") {
      setSignupStep(1);
      navigate("/signup");
    }
  }, []);

  // Apply stored referral code after signup (when session exists)
  useEffect(() => {
    if (!session?.access_token) return;
    const code = getStoredReferralCode();
    if (!code?.trim()) return;

    const apply = async () => {
      try {
        const url = `${
          import.meta.env.VITE_SUPABASE_URL
        }/functions/v1/make-server-8061e72e/referrals/apply`;
        const res = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ referralCode: code.trim() }),
        });
        clearStoredReferralCode();
        if (res.ok) setRefreshSeq((n) => n + 1);
      } catch {
        clearStoredReferralCode();
      }
    };
    apply();
  }, [session?.access_token]);

  // Fetch withdrawal mode and admin platform (min withdrawal, fee) for creator withdraw
  useEffect(() => {
    if (!session?.user) return;
    let cancelled = false;
    Promise.all([
      supabase
        .from("platform_settings")
        .select("key, value")
        .in("key", ["withdrawal_mode", "admin_platform"]),
    ]).then(([res]) => {
      if (cancelled || res.error) return;
      const rows = res.data || [];
      for (const row of rows) {
        if (row.key === "withdrawal_mode") {
          const manual = (row.value as { manual?: boolean } | null)?.manual;
          setWithdrawalModeManual(manual !== false);
        }
        if (row.key === "admin_platform") {
          const v = row.value as { min_withdrawal_amount?: number } | null;
          if (typeof v?.min_withdrawal_amount === "number")
            setMinWithdrawalAmount(v.min_withdrawal_amount);
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [session?.user?.id]);

  useEffect(() => {
    if (!session?.user?.id) {
      hydratedFromSnapshotRef.current = false;
      return;
    }
    const snapshot = readCreatorSnapshot(session.user.id);
    if (!snapshot) {
      hydratedFromSnapshotRef.current = false;
      return;
    }
    hydratedFromSnapshotRef.current = true;
    setCampaigns(snapshot.campaigns ?? []);
    setWalletBalance(snapshot.walletBalance ?? {
      available: 0,
      pending: 0,
      locked: 0,
      lifetime: 0,
    });
    setTransactions(snapshot.transactions ?? []);
    setHasMoreTransactions(snapshot.hasMoreTransactions ?? false);
    setBankAccount(snapshot.bankAccount);
    setProfile(snapshot.profile ?? null);
    setReferralData(snapshot.referralData ?? {
      referralCode: "",
      totalEarnings: 0,
      totalReferred: 0,
      referrals: [],
    });
    setCreatorProfile(snapshot.creatorProfile ?? null);
    setCreatorSocial(snapshot.creatorSocial ?? []);
    setCreatorPackages(snapshot.creatorPackages ?? []);
    setCreatorTier(snapshot.creatorTier ?? null);
    setTierProgress(snapshot.tierProgress ?? null);
    setCreatorRequestPendingCount(snapshot.creatorRequestPendingCount ?? 0);
    setWithdrawalModeManual(snapshot.withdrawalModeManual ?? true);
    setMinWithdrawalAmount(snapshot.minWithdrawalAmount ?? 5000);
    initialLoadDone.current = true;
  }, [session?.user?.id]);

  useEffect(() => {
    if (!session?.user?.id || dataLoading || dataError || !initialLoadDone.current)
      return;
    writeCreatorSnapshot(session.user.id, {
      cachedAt: Date.now(),
      campaigns,
      walletBalance,
      transactions,
      hasMoreTransactions,
      bankAccount,
      profile,
      referralData,
      creatorProfile,
      creatorSocial,
      creatorPackages,
      creatorTier,
      tierProgress,
      creatorRequestPendingCount,
      role,
      withdrawalModeManual,
      minWithdrawalAmount,
    });
  }, [
    session?.user?.id,
    dataLoading,
    dataError,
    campaigns,
    walletBalance,
    transactions,
    hasMoreTransactions,
    bankAccount,
    profile,
    referralData,
    creatorProfile,
    creatorSocial,
    creatorPackages,
    creatorTier,
    tierProgress,
    creatorRequestPendingCount,
    role,
    withdrawalModeManual,
    minWithdrawalAmount,
  ]);

  useEffect(() => {
    if (!isAuthenticated) return;
    if (!canPrefetchBundles()) return;
    if (typeof document !== "undefined" && document.visibilityState !== "visible")
      return;
    const prefetchByScreen: Partial<Record<Screen, () => Promise<unknown>>> = {
      // Keep Home light for first paint; prefetch starts after first navigation.
      campaigns: loadCampaignDetail,
      wallet: loadProfile,
      profile: loadCreatorRequestsList,
      insights: loadCampaigns,
      activity: loadCampaignDetail,
      "creator-requests": loadCampaigns,
      "campaign-detail": loadCampaigns,
    };
    const loader = prefetchByScreen[currentScreen];
    if (!loader) return;
    return scheduleDeferred(() => {
      void loader();
    }, 900);
  }, [isAuthenticated, currentScreen]);

  useEffect(() => {
    if (role !== "admin") return;
    if (!location.pathname.startsWith("/admin")) return;
    if (!canPrefetchBundles()) return;
    return scheduleDeferred(() => {
      void Promise.allSettled([
        loadAdminLayout(),
        loadAdminDashboard(),
      ]);
    }, 900);
  }, [role, location.pathname]);

  useEffect(() => {
    debugRenderEvent("App data-load effect fired", {
      sessionUserId: session?.user?.id ?? null,
      refreshSeq,
    });

    if (!session?.user) {
      debugRenderEvent("App data-load reset (no session)");
      setDataLoading(false);
      setDataError(null);
      setRole(null);
      setRoleLoading(false);
      setRoleError(null);
      setCampaigns([]);
      setWalletBalance({
        available: 0,
        pending: 0,
        locked: 0,
        lifetime: 0,
      });
      setTransactions([]);
      setHasMoreTransactions(false);
      setBankAccount(undefined);
      setProfile(null);
      setReferralData({
        referralCode: "",
        totalEarnings: 0,
        totalReferred: 0,
        referrals: [],
      });
      setCreatorProfile(null);
      setCreatorSocial([]);
      setCreatorPackages([]);
      setCreatorRequestPendingCount(0);
      setCreatorTier(null);
      setTierProgress(null);
      initialLoadDone.current = false;
      hydratedFromSnapshotRef.current = false;
      return;
    }
    if (roleLoading || (role !== "creator" && role !== "admin")) {
      setDataLoading(false);
      setDataError(null);
      return;
    }

    const userId = session.user.id;
    let cancelled = false;
    const formatDate = (value: string | number | Date | null | undefined) =>
      value
        ? new Date(value).toLocaleDateString(undefined, {
            year: "numeric",
            month: "short",
            day: "numeric",
          })
        : undefined;

    const load = async () => {
      const loadStartedAt = Date.now();
      debugRenderEvent("App data-load start", {
        sessionUserId: userId,
        refreshSeq,
      });
      setDataLoading(true);
      setDataError(null);
      try {
        const [
          { data: ccRows, error: ccError },
          { data: profileRow },
          { data: creatorRow },
          { count: pendingCount, error: pendingErr },
        ] = await Promise.all([
          supabase
            .from("creator_campaigns")
            .select(
              "id,status,rate,deadline,offer_date,last_feedback,post_url,views,likes,comments,shares,proof_asset_url,proof_link,sm_verification_status,campaign:campaigns(campaign_id,brand,brand_logo_url,title,platform,deliverable,timeline,compensation,campaign_type,prize_pool_total,contest_end_at,contest_rules,contest_audience,sm_panel_activity_type,source,source_campaign_id)",
            )
            .eq("creator_id", userId)
            .order("offer_date", { ascending: false }),
          supabase
            .from("profiles")
            .select(
              "full_name,brand_name,email,phone,account_type,referral_code,referral_earnings,referral_count,status,force_logout_version,role",
            )
            .eq("user_id", userId)
            .maybeSingle(),
          supabase
            .from("creators")
            .select("display_name, tier, wallet_id")
            .eq("creator_id", userId)
            .maybeSingle(),
          supabase
            .from("creator_request_items")
            .select("id", { count: "exact", head: true })
            .eq("creator_id", userId)
            .eq("status", "pending"),
        ]);

        if (cancelled) return;

        if (ccError) {
          logDevError("Creator campaigns fetch error:", ccError);
          const msg = ccError.message || "Failed to load campaigns.";
          setDataError(
            msg.includes("column")
              ? `${msg} Run the missing database migration.`
              : msg,
          );
          setCampaigns([]);
          toast.error(msg);
        } else {
          const baseCampaigns = (ccRows ?? []).map((row: any) => {
            const c = Array.isArray(row.campaign) ? row.campaign[0] : row.campaign;
            const rate = Number(row.rate ?? c?.compensation ?? 0);
            const contestEndAt = c?.contest_end_at;
            const contestRules = c?.contest_rules as
              | Campaign["contestRules"]
              | undefined;
            const hasMetrics =
              row.views != null ||
              row.likes != null ||
              row.comments != null ||
              row.shares != null;
            return {
              id: row.id,
              campaignId: c?.campaign_id,
              brand: c?.brand ?? "—",
              brandLogo: c?.brand_logo_url ?? undefined,
              title: c?.title ?? "Untitled",
              platform: c?.platform ?? "tiktok",
              deliverable: c?.deliverable ?? "",
              compensation: rate,
              rate,
              timeline: c?.timeline ?? "",
              status: row.status ?? "offered",
              deadline: formatDate(row.deadline),
              deadlineISO: row.deadline
                ? typeof row.deadline === "string"
                  ? row.deadline
                  : new Date(row.deadline).toISOString()
                : undefined,
              offerDate: formatDate(row.offer_date),
              offerDateISO: row.offer_date
                ? new Date(row.offer_date).toISOString()
                : undefined,
              lastFeedback: row.last_feedback ?? undefined,
              campaignType: c?.campaign_type ?? "request",
              prizePoolTotal:
                c?.prize_pool_total != null
                  ? Number(c.prize_pool_total)
                  : undefined,
              contestEndAt: contestEndAt
                ? typeof contestEndAt === "string"
                  ? contestEndAt
                  : new Date(contestEndAt).toISOString()
                : undefined,
              contestRules: contestRules ?? undefined,
              contestAudience:
                (c?.contest_audience as "public" | "fans_only") ?? undefined,
              smPanelActivityType: c?.sm_panel_activity_type ?? undefined,
              postUrl: row.post_url ?? undefined,
              proofAssetUrl: row.proof_asset_url ?? undefined,
              proofLink: row.proof_link ?? undefined,
              smVerificationStatus: row.sm_verification_status ?? undefined,
              source: (c?.source as "standalone" | "dttracker") ?? "standalone",
              sourceCampaignId: c?.source_campaign_id ?? undefined,
              metrics: hasMetrics
                ? {
                    views: row.views ?? 0,
                    likes: row.likes ?? 0,
                    comments: row.comments ?? 0,
                    shares: row.shares ?? 0,
                  }
                : undefined,
            };
          });
          setCampaigns(baseCampaigns);
        }

        setCreatorTier(creatorRow?.tier ?? null);
        setProfile({
          fullName:
            profileRow?.full_name ?? session.user.user_metadata?.full_name ?? "",
          brandName:
            profileRow?.brand_name ??
            profileRow?.full_name ??
            creatorRow?.display_name ??
            session.user.user_metadata?.brand_name ??
            "",
          email: profileRow?.email ?? session.user.email ?? "",
          phone: profileRow?.phone ?? session.user.user_metadata?.phone ?? "",
        });
        forceLogoutVersionRef.current = Number(
          profileRow?.force_logout_version ?? 0,
        );

        let referralCode = (profileRow?.referral_code ?? "").trim();
        if (!referralCode && profileRow) {
          const { data: ensured } = await supabase.rpc("ensure_referral_code");
          referralCode = (ensured ?? "").trim();
        }
        if (cancelled) return;
        setReferralData({
          referralCode,
          totalEarnings: Number(profileRow?.referral_earnings ?? 0),
          totalReferred: Number(profileRow?.referral_count ?? 0),
          referrals: [],
        });

        if (pendingErr) {
          logDevWarning("Creator request count fetch error:", pendingErr);
          setCreatorRequestPendingCount(0);
        } else {
          setCreatorRequestPendingCount(pendingCount ?? 0);
        }

        const walletId = creatorRow?.wallet_id as string | undefined;
        if (walletId) {
          const { data: bal } = await supabase
            .from("wallet_balances")
            .select("*")
            .eq("wallet_id", walletId)
            .maybeSingle();
          if (cancelled) return;
          setWalletBalance({
            available: Number(bal?.available_balance ?? 0),
            pending: Number(bal?.pending_earnings ?? 0),
            locked: Number(bal?.pending_withdrawals ?? 0),
            lifetime: Number(bal?.lifetime_earned ?? 0),
          });
          walletIdRef.current = walletId;
        } else {
          walletIdRef.current = null;
          setWalletBalance({
            available: 0,
            pending: 0,
            locked: 0,
            lifetime: 0,
          });
        }

        setDataLoading(false);
        initialLoadDone.current = true;

        void (async () => {
          try {
            const nowIso = new Date().toISOString();
            const [{ data: contestRows, error: contestError }, { data: smPanelRows, error: smPanelError }] =
              await Promise.all([
                supabase
                  .from("campaigns")
                  .select(
                    "campaign_id,brand,brand_logo_url,title,platform,deliverable,timeline,compensation,campaign_type,prize_pool_total,contest_end_at,contest_rules,contest_audience,sm_panel_activity_type,source,source_campaign_id,created_at",
                  )
                  .eq("campaign_type", "contest")
                  .eq("source", "dttracker")
                  .or(`contest_end_at.gt.${nowIso},contest_end_at.is.null`)
                  .order("created_at", { ascending: false }),
                supabase
                  .from("campaigns")
                  .select(
                    "campaign_id,brand,brand_logo_url,title,platform,deliverable,timeline,compensation,campaign_type,sm_panel_activity_type,source,source_campaign_id,created_at",
                  )
                  .eq("campaign_type", "sm_panel")
                  .eq("source", "dttracker")
                  .order("created_at", { ascending: false }),
              ]);
            if (cancelled) return;
            if (contestError) logDevWarning("Contest campaigns fetch error:", contestError);
            if (smPanelError) logDevWarning("SM panel campaigns fetch error:", smPanelError);
            setCampaigns((prev) => {
              const existingCampaignIds = new Set(
                prev.map((c) => c.campaignId).filter((id): id is string => !!id),
              );
              const extraContests = (contestRows ?? [])
                .filter(
                  (row: any) =>
                    row?.campaign_id && !existingCampaignIds.has(row.campaign_id),
                )
                .map((row: any) => {
                  const contestEndAt = row.contest_end_at;
                  const contestRules = row.contest_rules as
                    | Campaign["contestRules"]
                    | undefined;
                  return {
                    id: `contest-${row.campaign_id}`,
                    campaignId: row.campaign_id,
                    brand: row.brand ?? "—",
                    brandLogo: row.brand_logo_url ?? undefined,
                    title: row.title ?? "Untitled",
                    platform: row.platform ?? "tiktok",
                    deliverable: row.deliverable ?? "",
                    compensation: Number(row.compensation ?? 0),
                    rate: Number(row.compensation ?? 0),
                    timeline: row.timeline ?? "",
                    status: "offered",
                    deadline: formatDate(contestEndAt),
                    deadlineISO: contestEndAt
                      ? typeof contestEndAt === "string"
                        ? contestEndAt
                        : new Date(contestEndAt).toISOString()
                      : undefined,
                    offerDate: formatDate(row.created_at),
                    offerDateISO: row.created_at
                      ? new Date(row.created_at).toISOString()
                      : undefined,
                    campaignType: row.campaign_type ?? "contest",
                    prizePoolTotal:
                      row.prize_pool_total != null
                        ? Number(row.prize_pool_total)
                        : undefined,
                    contestEndAt: contestEndAt
                      ? typeof contestEndAt === "string"
                        ? contestEndAt
                        : new Date(contestEndAt).toISOString()
                      : undefined,
                    contestRules: contestRules ?? undefined,
                    contestAudience:
                      (row.contest_audience as "public" | "fans_only") ??
                      undefined,
                    smPanelActivityType: row.sm_panel_activity_type ?? undefined,
                    source:
                      (row.source as "standalone" | "dttracker") ?? "standalone",
                    sourceCampaignId: row.source_campaign_id ?? undefined,
                  };
                });

              const extraSmPanels = (smPanelRows ?? [])
                .filter(
                  (row: any) =>
                    row?.campaign_id && !existingCampaignIds.has(row.campaign_id),
                )
                .map((row: any) => ({
                  id: `sm_panel-${row.campaign_id}`,
                  campaignId: row.campaign_id,
                  brand: row.brand ?? "—",
                  brandLogo: row.brand_logo_url ?? undefined,
                  title: row.title ?? "Untitled",
                  platform: row.platform ?? "tiktok",
                  deliverable: row.deliverable ?? "",
                  compensation: Number(row.compensation ?? 0),
                  rate: Number(row.compensation ?? 0),
                  timeline: row.timeline ?? "",
                  status: "offered",
                  deadline: undefined,
                  deadlineISO: undefined,
                  offerDate: formatDate(row.created_at),
                  offerDateISO: row.created_at
                    ? new Date(row.created_at).toISOString()
                    : undefined,
                  campaignType: "sm_panel" as const,
                  smPanelActivityType: row.sm_panel_activity_type ?? undefined,
                  source:
                    (row.source as "standalone" | "dttracker") ?? "standalone",
                  sourceCampaignId: row.source_campaign_id ?? undefined,
                }));
              return [...prev, ...extraContests, ...extraSmPanels];
            });
          } catch (error) {
            logDevWarning("Deferred campaigns fetch failed:", error);
          }
        })();

        void (async () => {
          try {
            const [
              { data: csaData },
              { data: cpData },
              { data: cpkgData },
              { data: bankData },
              { data: tierProgressRows },
            ] = await Promise.all([
              supabase
                .from("creator_social_accounts")
                .select("*")
                .eq("creator_id", userId),
              supabase
                .from("creator_profiles")
                .select("*")
                .eq("user_id", userId)
                .maybeSingle(),
              supabase
                .from("creator_packages")
                .select("*")
                .eq("creator_id", userId),
              supabase
                .from("bank_accounts")
                .select(
                  "id,bank_name,bank_code,account_number,account_name,is_primary",
                )
                .eq("user_id", userId)
                .order("is_primary", { ascending: false })
                .limit(1),
              supabase.rpc("get_creator_tier_progress", { p_creator_id: userId }),
            ]);
            if (cancelled) return;
            setCreatorSocial((csaData ?? []) as CreatorSocialRow[]);
            setCreatorProfile((cpData ?? null) as CreatorProfileRow | null);
            setCreatorPackages((cpkgData ?? []) as CreatorPackageRow[]);
            const b = (bankData ?? [])[0];
            setBankAccount(
              b
                ? {
                    id: b.id,
                    bankName: b.bank_name,
                    bankCode: b.bank_code ?? undefined,
                    accountNumber: b.account_number,
                    accountName: b.account_name,
                  }
                : undefined,
            );
            const tp = (Array.isArray(tierProgressRows)
              ? tierProgressRows[0]
              : tierProgressRows) as
              | {
                  tier?: string;
                  completed_count?: number;
                  next_tier?: string | null;
                  completions_needed_for_next?: number;
                }
              | undefined;
            if (tp) {
              setTierProgress({
                tier: tp.tier ?? "rising",
                completed_count: Number(tp.completed_count ?? 0),
                next_tier: tp.next_tier ?? null,
                completions_needed_for_next: Number(
                  tp.completions_needed_for_next ?? 0,
                ),
              });
            }
          } catch (error) {
            logDevWarning("Deferred profile details fetch failed:", error);
          }
        })();

        if (walletIdRef.current) {
          void (async () => {
            try {
              const { data: ledgerRows } = await supabase
                .from("wallet_ledger")
                .select(
                  "ledger_id,type,amount,status,created_at,creator_campaign_id,cc:creator_campaigns(campaign:campaigns(title))",
                )
                .eq("wallet_id", walletIdRef.current)
                .order("created_at", { ascending: false })
                .range(0, 19);
              if (cancelled) return;
              const mapped = (ledgerRows ?? []).map((l: any) => ({
                id: l.ledger_id,
                type: l.type,
                amount: Number(l.amount),
                status:
                  l.status === "completed"
                    ? "cleared"
                    : l.status === "failed"
                      ? "reversed"
                      : "pending",
                campaign: l.cc?.campaign?.title ?? undefined,
                date: l.created_at
                  ? new Date(l.created_at).toLocaleDateString(undefined, {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })
                  : "",
              }));
              setTransactions(mapped);
              setHasMoreTransactions((ledgerRows ?? []).length === 20);
            } catch (error) {
              logDevWarning("Deferred wallet ledger fetch failed:", error);
            }
          })();
        } else {
          setTransactions([]);
          setHasMoreTransactions(false);
        }
      } catch (e) {
        if (cancelled) return;
        debugRenderEvent("App data-load error", {
          message: e instanceof Error ? e.message : "Failed to load data",
        });
        setDataError(e instanceof Error ? e.message : "Failed to load data");
        setDataLoading(false);
        initialLoadDone.current = true;
      } finally {
        const elapsed = Date.now() - loadStartedAt;
        debugRenderEvent("App data-load complete", {
          elapsedMs: elapsed,
        });
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [session?.user?.id, refreshSeq, role, roleLoading]);

  // When viewing Profile, ensure referral code exists (generate via RPC if missing) then refetch
  useEffect(() => {
    if (currentScreen !== "profile") {
      ensureReferralAttemptedRef.current = false;
      return;
    }
    if (!session?.user || (referralData.referralCode ?? "").trim()) return;
    if (ensureReferralAttemptedRef.current) return;
    ensureReferralAttemptedRef.current = true;
    let cancelled = false;
    (async () => {
      try {
        await supabase.rpc("ensure_referral_code");
        if (!cancelled) setRefreshSeq((s) => s + 1);
      } catch {
        /* RPC may be missing before migration */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [currentScreen, session?.user?.id, referralData.referralCode]);

  // Lazy-load referral list, bank account, creator profile/social/packages when user navigates to Profile (reduces first-paint)
  useEffect(() => {
    if (currentScreen !== "profile" || !session?.user?.id) return;
    if (dataLoading && !initialLoadDone.current) return;
    debugRenderEvent("App profile-lazy effect fired", {
      currentScreen,
      sessionUserId: session.user.id,
      dataLoading,
      hasInitialLoad: initialLoadDone.current,
      hasBankAccount: !!bankAccount,
      hasCreatorProfile: !!creatorProfile,
      creatorSocialCount: creatorSocial.length,
      creatorPackagesCount: creatorPackages.length,
    });
    let cancelled = false;
    (async () => {
      try {
        const referralCode = referralData.referralCode ?? "";
        const shouldFetchProfileDetails =
          !bankAccount ||
          !creatorProfile ||
          creatorSocial.length === 0 ||
          creatorPackages.length === 0;
        debugRenderEvent("App profile-lazy fetch decision", {
          shouldFetchProfileDetails,
          hasReferralCode: referralCode.trim().length > 0,
        });

        const [refRes, bankRes, cpRes, csaRes, cpkgRes] = await Promise.all([
          referralCode.trim()
            ? supabase
                .from("referrals")
                .select(
                  "id,status,created_at,referred_user_id,earned_from_referred",
                )
                .eq("referrer_user_id", session.user.id)
                .order("created_at", { ascending: false })
                .limit(50)
            : Promise.resolve({ data: [] as any[] }),
          shouldFetchProfileDetails
            ? supabase
                .from("bank_accounts")
                .select(
                  "id,bank_name,bank_code,account_number,account_name,is_primary",
                )
                .eq("user_id", session.user.id)
                .order("is_primary", { ascending: false })
                .limit(1)
            : Promise.resolve({ data: [] as any[] }),
          shouldFetchProfileDetails
            ? supabase
                .from("creator_profiles")
                .select("*")
                .eq("user_id", session.user.id)
                .maybeSingle()
            : Promise.resolve({ data: creatorProfile as any }),
          shouldFetchProfileDetails
            ? supabase
                .from("creator_social_accounts")
                .select("*")
                .eq("creator_id", session.user.id)
            : Promise.resolve({ data: creatorSocial as any[] }),
          shouldFetchProfileDetails
            ? supabase
                .from("creator_packages")
                .select("*")
                .eq("creator_id", session.user.id)
            : Promise.resolve({ data: creatorPackages as any[] }),
        ]);
        if (cancelled) return;
        const refRows = refRes.data ?? [];
        const referredIds = refRows.map((r: any) => r.referred_user_id);
        const { data: referredProfiles } = referredIds.length
          ? await supabase
              .from("profiles")
              .select("user_id,brand_name,full_name")
              .in("user_id", referredIds)
          : { data: [] as any[] };
        const nameById = new Map(
          (referredProfiles ?? []).map((p: any) => [
            p.user_id,
            p.brand_name || p.full_name || "New user",
          ]),
        );
        setReferralData((prev) => ({
          ...prev,
          totalReferred: prev.totalReferred || refRows.length,
          referrals: refRows.map((r: any) => ({
            id: r.id,
            name: nameById.get(r.referred_user_id) ?? "New user",
            joinedDate: r.created_at
              ? new Date(r.created_at).toLocaleDateString(undefined, {
                  year: "numeric",
                  month: "short",
                })
              : "",
            earnings: Number(r.earned_from_referred ?? 0),
            status: r.status === "active" ? "active" : "inactive",
          })),
        }));
        if (shouldFetchProfileDetails) {
          const b = (bankRes.data ?? [])[0];
          setBankAccount(
            b
              ? {
                  id: b.id,
                  bankName: b.bank_name,
                  bankCode: b.bank_code ?? undefined,
                  accountNumber: b.account_number,
                  accountName: b.account_name,
                }
              : undefined,
          );
          setCreatorProfile((cpRes.data ?? null) as CreatorProfileRow | null);
          setCreatorSocial((csaRes.data ?? []) as CreatorSocialRow[]);
          setCreatorPackages((cpkgRes.data ?? []) as CreatorPackageRow[]);
        }
      } catch {
        debugRenderEvent("App profile-lazy effect failed");
        /* non-critical */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    currentScreen,
    session?.user?.id,
    referralData.referralCode,
    dataLoading,
  ]);

  const engagementData = useMemo(() => {
    const byDate: Record<
      string,
      { views: number; likes: number; comments: number; shares: number }
    > = {};
    for (const c of campaigns) {
      const dateKey =
        c.offerDate ??
        (c.deadlineISO
          ? new Date(c.deadlineISO).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
              year: "numeric",
            })
          : null);
      if (!dateKey) continue;
      if (!byDate[dateKey])
        byDate[dateKey] = { views: 0, likes: 0, comments: 0, shares: 0 };
      const m = c.metrics ?? {};
      byDate[dateKey].views += m.views ?? 0;
      byDate[dateKey].likes += m.likes ?? 0;
      byDate[dateKey].comments += m.comments ?? 0;
      byDate[dateKey].shares += m.shares ?? 0;
    }
    return Object.entries(byDate)
      .map(([date, m]) => ({
        date,
        views: m.views,
        likes: m.likes,
        comments: m.comments,
        shares: m.shares,
        engagements: m.likes + m.comments + m.shares,
      }))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [campaigns]);

  const insightsStats = useMemo(() => {
    const submitted = campaigns.filter((c) => c.status === "submitted").length;
    const approved = campaigns.filter((c) =>
      ["approved", "ready_to_post", "posted_submitted"].includes(c.status),
    ).length;
    const published = campaigns.filter((c) =>
      ["posted_verified", "paid"].includes(c.status),
    ).length;
    const totalViews = campaigns.reduce(
      (sum, c) => sum + (c.metrics?.views ?? 0),
      0,
    );
    const totalEngagements = campaigns.reduce(
      (sum, c) =>
        sum +
        (c.metrics?.likes ?? 0) +
        (c.metrics?.comments ?? 0) +
        (c.metrics?.shares ?? 0),
      0,
    );
    const postsWithMetrics = campaigns.filter(
      (c) =>
        (c.metrics?.views ?? 0) > 0 ||
        (c.metrics?.likes ?? 0) > 0 ||
        (c.metrics?.comments ?? 0) > 0 ||
        (c.metrics?.shares ?? 0) > 0,
    ).length;
    const avgViewsPerPost =
      postsWithMetrics > 0 ? Math.round(totalViews / postsWithMetrics) : 0;
    const engagementRate =
      totalViews > 0 ? (totalEngagements / totalViews) * 100 : 0;
    return {
      postsSubmitted: submitted,
      postsApproved: approved,
      postsPublished: published,
      totalViews,
      totalEngagements,
      avgViewsPerPost,
      engagementRate,
      earningsUnlocked: walletBalance.lifetime,
      earningsPending: walletBalance.pending,
    };
  }, [campaigns, walletBalance.lifetime, walletBalance.pending]);

  const insightsPosts = useMemo(() => {
    const statuses = [
      "submitted",
      "approved",
      "ready_to_post",
      "posted_submitted",
      "posted_verified",
      "paid",
    ];
    return campaigns
      .filter((c) => statuses.includes(c.status))
      .map((c) => {
        const isVerified = ["posted_verified", "paid"].includes(c.status);
        const isPaid = c.status === "paid";
        return {
          id: c.id,
          campaign: c.title,
          platform: c.platform,
          postUrl: c.postUrl ?? "#",
          datePosted: c.offerDate ?? "—",
          views: c.metrics?.views ?? 0,
          likes: c.metrics?.likes ?? 0,
          comments: c.metrics?.comments ?? 0,
          shares: c.metrics?.shares ?? 0,
          status: (isVerified ? "verified" : "pending_scrape") as
            | "pending_scrape"
            | "verified"
            | "flagged",
          paymentStatus: (isPaid
            ? "paid"
            : isVerified
              ? "unlocked"
              : "locked") as "locked" | "unlocked" | "paid",
          amount: c.rate ?? c.compensation ?? 0,
          campaignType: c.campaignType ?? undefined,
        };
      });
  }, [campaigns]);

  const workSummary = useMemo(() => {
    const offers = campaigns.filter((c) => c.status === "offered");
    const needsAction = campaigns.filter((c) =>
      ["needs_revision", "ready_to_post"].includes(c.status),
    );
    const active = campaigns.filter((c) =>
      [
        "accepted",
        "in_draft",
        "submitted",
        "approved",
        "ready_to_post",
        "posted_submitted",
      ].includes(c.status),
    );
    const withDeadline = campaigns
      .filter((c) => c.deadlineISO)
      .sort((a, b) => (a.deadlineISO! < b.deadlineISO! ? -1 : 1));
    const next = withDeadline[0];
    const nextDeadline = next
      ? (() => {
          const d = new Date(next.deadlineISO!);
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          d.setHours(0, 0, 0, 0);
          const daysLeft = Math.max(
            0,
            Math.ceil((d.getTime() - today.getTime()) / 86400000),
          );
          return {
            campaign: next.title,
            date:
              next.deadline ??
              d.toLocaleDateString(undefined, {
                year: "numeric",
                month: "short",
                day: "numeric",
              }),
            daysLeft,
          };
        })()
      : undefined;
    return {
      pendingOffers: offers.length,
      needsAction: needsAction.length,
      activeCampaigns: active.length,
      ...(nextDeadline && { nextDeadline }),
    };
  }, [campaigns]);

  const priorityItems = useMemo(() => {
    const items: Array<{
      id: string;
      type: "offer" | "revision" | "post_link" | "proof";
      campaign: string;
      message: string;
      urgent: boolean;
      campaignRef: Campaign;
    }> = [];
    const offers = campaigns.filter((c) => c.status === "offered");
    const needsRevision = campaigns.filter(
      (c) => c.status === "needs_revision",
    );
    const readyToPost = campaigns.filter((c) => c.status === "ready_to_post");
    for (const c of offers) {
      items.push({
        id: c.id,
        type: "offer",
        campaign: c.title,
        message: "New campaign offer - Review and respond",
        urgent: false,
        campaignRef: c,
      });
    }
    for (const c of needsRevision) {
      const deadline = c.deadline ?? "soon";
      items.push({
        id: c.id,
        type: "revision",
        campaign: c.title,
        message: `Content needs revision - Resubmit by ${deadline}`,
        urgent: true,
        campaignRef: c,
      });
    }
    for (const c of readyToPost) {
      items.push({
        id: c.id,
        type: "post_link",
        campaign: c.title,
        message: "Submit your post link",
        urgent: false,
        campaignRef: c,
      });
    }
    return items;
  }, [campaigns]);

  const mockCreators: Creator[] = [
    {
      id: "1",
      name: "Chioma Adeleke",
      platform: "TikTok",
      niche: "Fashion & Lifestyle",
      followers: 125000,
      engagement: 8.5,
      avgViews: 45000,
      rate: 180000,
      status: "active",
      campaigns: 12,
      earnings: 2100000,
      availableBalance: 850000,
      activeCampaigns: 2,
    },
    {
      id: "2",
      name: "Tunde Okafor",
      platform: "Instagram",
      niche: "Tech Reviews",
      followers: 89000,
      engagement: 6.2,
      avgViews: 28000,
      rate: 150000,
      status: "active",
      campaigns: 8,
      earnings: 1200000,
      availableBalance: 320000,
      activeCampaigns: 1,
    },
    {
      id: "3",
      name: "Amara Johnson",
      platform: "YouTube",
      niche: "Beauty & Skincare",
      followers: 210000,
      engagement: 12.3,
      avgViews: 85000,
      rate: 350000,
      status: "active",
      campaigns: 15,
      earnings: 4800000,
      availableBalance: 0,
      activeCampaigns: 0,
    },
  ];

  // Auth handlers
  const handleAccountComplete = (data: AccountData) => {
    setAccountData(data);
    setSignupStep(2);
  };

  const handleSocialComplete = (profiles: SocialProfile[]) => {
    setSocialProfiles(profiles);
    setSignupStep(3);
  };

  const handlePayoutComplete = async (data: PayoutData) => {
    setPayoutData(data);
    if (!accountData?.email) {
      setSignupStep(1);
      navigate("/login");
      return;
    }

    // If password was provided, create an email+password user.
    // Otherwise, default to magic link.
    // All users are creators in Dobble Tap
    const { data: signUpData, error } = await supabase.auth.signUp({
      email: accountData.email,
      password: accountData.password,
      options: {
        data: {
          full_name: accountData.fullName,
          phone: accountData.phone,
          account_type: "creator",
          role: "creator",
        },
        emailRedirectTo: `${window.location.origin}/`,
      },
    });

    if (error) {
      console.error("Sign up failed:", error);
      toast.error(error.message);
      return;
    }

    // If we have a session (meaning email confirmation is OFF), we can upsert the profile.
    // If we DON'T have a session (email confirmation is likely ON), the upsert will fail with 401.
    // In that case, we rely on the database trigger to create the basic profile.
    if (signUpData.session && signUpData.user) {
      const { error: profileError } = await supabase.from("profiles").upsert(
        {
          user_id: signUpData.user.id,
          full_name: accountData.fullName,
          brand_name: accountData.brandName,
          email: accountData.email,
          phone: accountData.phone,
          account_type: "creator",
          created_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      );

      if (profileError) {
        console.error("Profile enhancement failed (likely RLS):", profileError);
      }
    } else if (signUpData.user) {
      console.log(
        "User created but no session (email confirmation likely required). Trigger should handle profile.",
      );
    }

    // Always show the success screen to confirm registration
    setSignupStep(4);
  };

  const handleBackSignup = () => {
    if (signupStep > 1) {
      setSignupStep((prev) => (prev - 1) as 1 | 2 | 3 | 4);
    }
  };

  const switchToLogin = () => {
    setSignupStep(1);
    navigate("/login");
  };

  const switchToSignup = () => {
    setSignupStep(1);
    navigate("/signup");
  };

  // Login is handled by magic link; session updates via onAuthStateChange

  // Navigation handlers (sync state and URL)
  const handleNavigate = (screen: Screen) => {
    startTransition(() => {
      setCurrentScreen(screen);
      if (screen !== "campaign-detail") setSelectedCampaign(null);
      // Clear campaign tab override unless it was explicitly set just before this call
      if (screen !== "campaigns") setCampaignInitialTab(undefined);
    });
    navigate(screenToPath(screen, accountType));
  };

  const handleViewCampaign = (campaign: Campaign) => {
    startTransition(() => {
      setSelectedCampaign(campaign);
      setCurrentScreen("campaign-detail");
    });
    // URL stays on list (work/execution/activations); detail is state-driven
  };

  const signOutAndRedirect = useCallback(async () => {
    // Prevent onAuthStateChange from re-applying a stale session
    signingOutRef.current = true;
    const userId = session?.user?.id;
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch {
      // force-clear even if library throws
    }
    // Belt-and-suspenders: nuke the Supabase localStorage token directly
    // in case signOut({ scope: 'local' }) silently failed to clear it.
    try {
      const projectRef = (import.meta.env.VITE_SUPABASE_URL as string)
        .replace('https://', '')
        .split('.')[0];
      localStorage.removeItem(`sb-${projectRef}-auth-token`);
      localStorage.removeItem("dobbletap_setup_progress");
    } catch {
      // storage access can fail in some contexts
    }
    // Manually clear session state
    setSession(null);
    setRole(null);
    setRoleLoading(false);
    if (userId) clearCreatorSnapshot(userId);
    navigate("/login");
  }, [navigate, session?.user?.id]);

  const handleToggleAuth = async () => {
    if (isAuthenticated) {
      await signOutAndRedirect();
    }
  };

  const handleResendVerificationEmail = useCallback(async () => {
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: session?.user?.email ?? "",
      });
      if (error) throw error;
      toast.success("Verification email sent. Check your inbox.");
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Failed to send verification email",
      );
    }
  }, [session?.user?.email]);

  const handleRetryLoad = () => {
    if (session?.user?.id) clearCreatorSnapshot(session.user.id);
    setDataError(null);
    setRefreshSeq((n) => n + 1);
  };

  useEffect(() => {
    if (!session?.user?.id) return;
    let isChecking = false;
    let cancelled = false;

    const checkForceLogout = async () => {
      if (isChecking || cancelled) return;
      isChecking = true;
      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("force_logout_version,status")
          .eq("user_id", session.user.id)
          .maybeSingle();
        if (error || !data) return;
        const currentVersion = Number(data.force_logout_version ?? 0);
        if (
          forceLogoutVersionRef.current &&
          currentVersion > forceLogoutVersionRef.current
        ) {
          await signOutAndRedirect();
          return;
        }
        forceLogoutVersionRef.current = currentVersion;
        if (data.status === "banned") {
          await signOutAndRedirect();
        }
      } catch (err) {
        console.error("Force logout poll failed:", err);
      } finally {
        isChecking = false;
      }
    };

    const interval = setInterval(checkForceLogout, 15_000);
    checkForceLogout();

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [session?.user?.id, signOutAndRedirect]);

  const handleWithdraw = async (
    amount: number,
    note?: string,
    opts?: { test?: boolean },
  ): Promise<void> => {
    if (!session?.access_token) throw new Error("Not authenticated");
    const url = `${
      import.meta.env.VITE_SUPABASE_URL
    }/functions/v1/make-server-8061e72e/payments/withdraw/initiate`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
        apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
      },
      body: JSON.stringify({
        amount,
        currency,
        note,
        bank_account_id: bankAccount?.id ?? null,
        test: opts?.test ?? false,
        manual: withdrawalModeManual,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      error?: string;
      status?: string;
      manual?: boolean;
    };
    if (!res.ok) {
      toast.error(data?.error ?? "Withdrawal failed");
      throw new Error(data?.error ?? "Withdrawal failed");
    }
    if (data.manual && data.status === "pending") {
      toast.success(
        "Withdrawal requested. You'll be paid manually within a few business days.",
      );
    } else {
      toast.success("Withdrawal initiated");
    }
    setRefreshSeq((n) => n + 1);
  };

  const handleLoadMoreTransactions = useCallback(async () => {
    const wid = walletIdRef.current;
    if (!wid) return;
    const offset = transactions.length;
    const { data: ledgerRows } = await supabase
      .from("wallet_ledger")
      .select(
        "ledger_id,type,amount,status,created_at,creator_campaign_id,cc:creator_campaigns(campaign:campaigns(title))",
      )
      .eq("wallet_id", wid)
      .order("created_at", { ascending: false })
      .range(offset, offset + 19);
    const mapped = (ledgerRows ?? []).map((l: any) => ({
      id: l.ledger_id,
      type: l.type,
      amount: Number(l.amount),
      status:
        l.status === "completed"
          ? "cleared"
          : l.status === "failed"
            ? "reversed"
            : "pending",
      campaign: l.cc?.campaign?.title ?? undefined,
      date: l.created_at
        ? new Date(l.created_at).toLocaleDateString(undefined, {
            year: "numeric",
            month: "short",
            day: "numeric",
          })
        : "",
    }));
    setTransactions((prev) => [...prev, ...mapped]);
    setHasMoreTransactions((ledgerRows ?? []).length === 20);
  }, [transactions.length]);

  // Real-time verification status updates for SM Panel and Contests
  const handleVerificationChange = useCallback((update: VerificationUpdate) => {
    console.log("[App] Verification status changed:", update);

    // Update campaigns state to reflect new status
    setCampaigns((prevCampaigns) =>
      prevCampaigns.map((campaign) => {
        if (update.type === "sm_panel" && campaign.id === update.campaignId) {
          return {
            ...campaign,
            smVerificationStatus: update.newStatus,
            status: update.campaignStatus || campaign.status,
          };
        }
        if (
          update.type === "contest" &&
          campaign.campaignId === update.campaignId
        ) {
          return {
            ...campaign,
            // Contest verification status would be on the entry, not the campaign
            // The notification is the main value here
          };
        }
        return campaign;
      }),
    );

    // Trigger wallet refresh if payment processed
    if (update.newStatus === "verified" || update.campaignStatus === "paid") {
      console.log("[App] Payment processed, refreshing wallet");
      setRefreshSeq((n) => n + 1);
    }
  }, []);

  const handleRealtimeNavigate = useCallback(
    (path: string) => navigate(path),
    [navigate],
  );

  useVerificationStatus({
    creatorId: session?.user?.id ?? "",
    onStatusChange: handleVerificationChange,
    onNavigate: handleRealtimeNavigate,
  });

  const handleSaveProfile = async (next: ProfileData) => {
    if (!session?.user) return;
    try {
      const effectiveBrandName =
        (next.brandName && next.brandName.trim()) || next.fullName || "";
      setProfile(next);
      await Promise.all([
        supabase
          .from("profiles")
          .update({
            full_name: next.fullName,
            brand_name: effectiveBrandName,
            email: next.email,
            phone: next.phone,
          })
          .eq("user_id", session.user.id),
        supabase
          .from("creators")
          .update({ display_name: effectiveBrandName })
          .eq("creator_id", session.user.id),
      ]);
      toast.success("Profile saved");
    } catch {
      toast.error("Failed to save profile");
    }
  };

  const handleSaveBank = async (next: BankAccount) => {
    if (!session?.user) return;
    try {
      setBankAccount(next);
      await supabase.from("bank_accounts").upsert({
        id: next.id ? next.id : undefined,
        user_id: session.user.id,
        bank_name: next.bankName,
        bank_code: next.bankCode ?? null,
        account_number: next.accountNumber,
        account_name: next.accountName,
        is_primary: true,
      });
      toast.success("Bank details saved");
    } catch {
      toast.error("Failed to save bank details");
    }
  };

  const handleSaveCreatorProfile = async (data: {
    display_name: string;
    location: string;
    niches: string[];
    audience_region: string;
    gender: string;
  }) => {
    if (!session?.user) return;
    try {
      const existing = creatorProfile;
      const row = {
        user_id: session.user.id,
        display_name: data.display_name,
        location: data.location,
        niches: data.niches,
        audience_region: data.audience_region,
        gender: data.gender || null,
        title: existing?.title ?? "Creator",
        bio: existing?.bio ?? null,
        languages: existing?.languages?.length
          ? existing.languages
          : ["English"],
        updated_at: new Date().toISOString(),
      };
      const { error } = await supabase
        .from("creator_profiles")
        .upsert(row, { onConflict: "user_id" });
      if (error) throw error;
      await supabase
        .from("creators")
        .update({
          display_name: data.display_name,
          updated_at: new Date().toISOString(),
        })
        .eq("creator_id", session.user.id);
      toast.success("Creator profile saved");
    } catch {
      toast.error("Failed to save creator profile");
    }
  };

  const handleSeedDemoOffers = async (): Promise<{
    ok: boolean;
    error?: string;
  }> => {
    try {
      // Ensure platform demo campaigns exist (so agency/brand list and creator offers can use them)
      const platformRes = await supabase.rpc("seed_platform_demo_campaigns");
      const platformResult =
        (platformRes.data as { ok?: boolean; error?: string }) ?? {};
      if (!platformRes.error && platformResult.ok !== false) {
        setRefreshSeq((n) => n + 1);
      }
    } catch {
      // RPC may not exist if migration 20260210000001 not run yet; continue to seed_demo_campaigns
    }
    // Add demo offers for current user as creator (so creator sees offers; agency gets a creators row + offers too)
    const { data, error } = await supabase.rpc("seed_demo_campaigns");
    if (error) {
      toast.error(error.message);
      setRefreshSeq((n) => n + 1); // refetch so list is up to date
      return { ok: false, error: error.message };
    }
    const res =
      (data as { ok?: boolean; error?: string; message?: string }) ?? {};
    if (res.ok) {
      toast.success(res.message ?? "Demo campaigns loaded");
    } else {
      const errMsg = res.error ?? "Failed to load demo campaigns";
      toast.error(errMsg);
    }
    // Always refetch so the Campaigns page reflects latest data (offers just added or existing)
    setRefreshSeq((n) => n + 1);
    return {
      ok: !!res.ok,
      error: res.ok
        ? undefined
        : (res.error ?? "Failed to load demo campaigns"),
    };
  };

  // Campaign creation and offer sending happen in DTTracker, not Dobble Tap

  const handleAcceptOffer = async (amount: number) => {
    if (!selectedCampaign?.id || !session?.user) return;
    const oldStatus = selectedCampaign.status;
    const isSyntheticId =
      typeof selectedCampaign.id === "string" &&
      (selectedCampaign.id.startsWith("contest-") ||
        selectedCampaign.id.startsWith("sm_panel-"));
    const campaignId = selectedCampaign.campaignId;

    let creatorCampaignId: string = selectedCampaign.id;

    if (isSyntheticId && campaignId) {
      const { data: row, error: upsertErr } = await supabase
        .from("creator_campaigns")
        .upsert(
          {
            creator_id: session.user.id,
            campaign_id: campaignId,
            status: "accepted",
            rate: amount,
            offer_date: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
          { onConflict: "creator_id,campaign_id" },
        )
        .select("id")
        .single();
      if (upsertErr || !row?.id) {
        console.error("[accept] Upsert creator_campaigns error:", upsertErr);
        toast.error(upsertErr?.message ?? "Failed to accept offer");
        return;
      }
      creatorCampaignId = row.id;
    } else {
      await supabase
        .from("creator_campaigns")
        .update({
          status: "accepted",
          rate: amount,
          updated_at: new Date().toISOString(),
        })
        .eq("id", selectedCampaign.id)
        .eq("creator_id", session.user.id);
    }

    // Sync status change to DTTracker
    if (session.access_token) {
      try {
        const syncUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/make-server-8061e72e/sync/status-change`;
        await fetch(syncUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            creatorCampaignId,
            oldStatus: oldStatus || "offered",
            newStatus: "accepted",
          }),
        }).catch((err) => {
          console.error("[sync] Failed to sync accept offer:", err);
        });
      } catch (err) {
        console.error("[sync] Error syncing accept offer:", err);
      }
    }

    setRefreshSeq((n) => n + 1);
    setSelectedCampaign((prev) =>
      prev
        ? { ...prev, id: creatorCampaignId, status: "accepted", rate: amount }
        : null,
    );
  };

  const handleDeclineOffer = async () => {
    if (!selectedCampaign?.id || !session?.user) return;
    const oldStatus = selectedCampaign.status;
    await supabase
      .from("creator_campaigns")
      .update({ status: "cancelled", updated_at: new Date().toISOString() })
      .eq("id", selectedCampaign.id)
      .eq("creator_id", session.user.id);

    // Sync status change to DTTracker
    if (session.access_token) {
      try {
        const syncUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/make-server-8061e72e/sync/status-change`;
        await fetch(syncUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            creatorCampaignId: selectedCampaign.id,
            oldStatus: oldStatus || "offered",
            newStatus: "cancelled",
          }),
        }).catch((err) => {
          console.error("[sync] Failed to sync decline offer:", err);
        });
      } catch (err) {
        console.error("[sync] Error syncing decline offer:", err);
      }
    }

    setRefreshSeq((n) => n + 1);
    setCurrentScreen("campaigns");
    setSelectedCampaign(null);
  };

  const handleSubmitForReview = async () => {
    if (!selectedCampaign?.id || !session?.user) return;
    await supabase
      .from("creator_campaigns")
      .update({ status: "submitted", updated_at: new Date().toISOString() })
      .eq("id", selectedCampaign.id)
      .eq("creator_id", session.user.id);
    setRefreshSeq((n) => n + 1);
    setSelectedCampaign((prev) =>
      prev ? { ...prev, status: "submitted" } : null,
    );
  };

  const handlePostConfirm = () => {
    setRefreshSeq((n) => n + 1);
    setCurrentScreen("campaigns");
    setSelectedCampaign(null);
  };

  const handleDemoApprove = async () => {
    if (!selectedCampaign?.id || !session?.user) return;
    await supabase
      .from("creator_campaigns")
      .update({ status: "approved", updated_at: new Date().toISOString() })
      .eq("id", selectedCampaign.id)
      .eq("creator_id", session.user.id);
    setRefreshSeq((n) => n + 1);
    setSelectedCampaign((prev) =>
      prev ? { ...prev, status: "approved" } : null,
    );
  };

  const handleSmPanelSubmit = async (proofFile?: File, storyUrl?: string) => {
    if (!selectedCampaign?.id || !session?.user) return;
    const isStoryCampaign =
      selectedCampaign.smPanelActivityType === "instagram_story" ||
      selectedCampaign.smPanelActivityType === "tiktok_story";
    if (!proofFile && !storyUrl) {
      toast.error("Please provide a screenshot or story link");
      return;
    }
    if (!isStoryCampaign && !proofFile && storyUrl) {
      toast.error(
        "This task requires a screenshot. Story link is only for story post campaigns.",
      );
      return;
    }

    const isSyntheticId =
      typeof selectedCampaign.id === "string" &&
      (selectedCampaign.id.startsWith("contest-") ||
        selectedCampaign.id.startsWith("sm_panel-"));
    let creatorCampaignId: string = selectedCampaign.id;
    if (isSyntheticId && selectedCampaign.campaignId) {
      const { data: row } = await supabase
        .from("creator_campaigns")
        .select("id")
        .eq("creator_id", session.user.id)
        .eq("campaign_id", selectedCampaign.campaignId)
        .maybeSingle();
      if (row?.id) {
        creatorCampaignId = row.id;
      } else {
        const { data: upserted, error: upsertErr } = await supabase
          .from("creator_campaigns")
          .upsert(
            {
              creator_id: session.user.id,
              campaign_id: selectedCampaign.campaignId,
              status: "accepted",
              rate: selectedCampaign.rate ?? selectedCampaign.compensation ?? 0,
              offer_date: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            },
            { onConflict: "creator_id,campaign_id" },
          )
          .select("id")
          .single();
        if (upsertErr || !upserted?.id) {
          toast.error(upsertErr?.message ?? "Failed to resolve campaign");
          return;
        }
        creatorCampaignId = upserted.id;
      }
    }

    try {
      let proofUrl: string | undefined;
      if (proofFile) {
        const fileExt = proofFile.name.split(".").pop() || "png";
        const objectPath = `${session.user.id}/${creatorCampaignId}/${Date.now()}.${fileExt}`;
        const { error: uploadErr } = await supabase.storage
          .from("proofs")
          .upload(objectPath, proofFile, {
            upsert: true,
            contentType: proofFile.type,
          });
        if (uploadErr) {
          console.error("[sm-panel] Storage upload error:", uploadErr);
          toast.error(`Upload failed: ${uploadErr.message}`);
          return;
        }
        const { data: signedUrlData, error: signedUrlErr } =
          await supabase.storage
            .from("proofs")
            .createSignedUrl(objectPath, 60 * 60 * 24 * 365); // 1 year
        if (signedUrlErr || !signedUrlData?.signedUrl) {
          console.error("[sm-panel] Signed URL error:", signedUrlErr);
          toast.error("Failed to generate proof URL");
          return;
        }
        proofUrl = signedUrlData.signedUrl;
      }

      const oldStatus = selectedCampaign.status;
      const updatePayload: Record<string, unknown> = {
        status: "posted_submitted",
        sm_verification_status: "pending",
        updated_at: new Date().toISOString(),
      };
      if (proofUrl) updatePayload.proof_asset_url = proofUrl;
      if (isStoryCampaign && storyUrl) updatePayload.proof_link = storyUrl;

      const { error: updateErr } = await supabase
        .from("creator_campaigns")
        .update(updatePayload as Record<string, string | undefined>)
        .eq("id", creatorCampaignId)
        .eq("creator_id", session.user.id);
      if (updateErr) {
        console.error("[sm-panel] DB update error:", updateErr);
        toast.error(`Failed to save: ${updateErr.message}`);
        return;
      }

      let syncFailed = false;
      const activationId = selectedCampaign?.sourceCampaignId;

      if (session.access_token) {
        const baseUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/make-server-8061e72e`;
        const headers = {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        };

        try {
          const statusRes = await fetch(`${baseUrl}/sync/status-change`, {
            method: "POST",
            headers,
            body: JSON.stringify({
              creatorCampaignId,
              oldStatus: oldStatus || "accepted",
              newStatus: "posted_submitted",
            }),
          });
          if (!statusRes.ok) {
            syncFailed = true;
            const errBody = await statusRes.text().catch(() => "");
            console.warn(
              "[sync] status-change failed:",
              statusRes.status,
              errBody,
            );
          }

          if (selectedCampaign?.campaignType === "sm_panel") {
            const progressRes = await fetch(
              `${baseUrl}/sync/sm-panel-progress`,
              {
                method: "POST",
                headers,
                body: JSON.stringify({ creatorCampaignId }),
              },
            );
            if (!progressRes.ok) {
              syncFailed = true;
              const errBody = await progressRes.text().catch(() => "");
              console.warn(
                "[sync] sm-panel-progress failed:",
                progressRes.status,
                errBody,
              );
            }
          }
        } catch (err) {
          syncFailed = true;
          console.error("[sync] Error syncing SM panel submit:", err);
        }

        if (syncFailed) {
          const msg = activationId
            ? `Proof saved. Could not notify DTTracker (activation ID: ${activationId}). Link campaign in Admin if needed.`
            : "Proof saved. Could not notify DTTracker. Link this campaign in Admin to sync.";
          toast.warning(msg, { duration: 6000 });
        }
      }

      toast.success("Proof submitted for review");
      setRefreshSeq((n) => n + 1);
      setSelectedCampaign((prev) =>
        prev
          ? {
              ...prev,
              id: creatorCampaignId,
              status: "posted_submitted",
              smVerificationStatus: "pending",
              ...(proofUrl && { proofAssetUrl: proofUrl }),
              ...(isStoryCampaign && storyUrl && { proofLink: storyUrl }),
            }
          : null,
      );
    } catch (err) {
      console.error("[sm-panel] Unexpected error:", err);
      toast.error(
        err instanceof Error ? err.message : "Failed to submit proof",
      );
    }
  };

  // Render auth flow
  // Always render reset-password immediately — it handles its own auth state
  if (sessionLoading && location.pathname !== "/reset-password") {
    return <FullScreenLoader label="Loading your workspace..." />;
  }

  const adminView = (
    <Suspense fallback={<FullScreenLoader label="Loading admin console..." />}>
      <AdminLayout
        currentPath={location.pathname}
        onNavigate={(path) => navigate(path)}
        adminEmail={session?.user?.email || ""}
        onLogout={handleToggleAuth}
      >
        <Routes>
          <Route path="/" element={<AdminDashboard />} />
          <Route path="/users" element={<AdminUsers />} />
          <Route path="/campaigns" element={<AdminCampaignsPage />} />
          <Route path="/referrals" element={<AdminReferrals />} />
          <Route path="/withdrawals" element={<AdminWithdrawals />} />
          <Route path="/analytics" element={<AdminAnalytics />} />
          <Route path="/settings" element={<AdminSettings />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </AdminLayout>
    </Suspense>
  );

  const creatorView = (
    <div className="min-h-screen bg-[#0A0A0A] pb-20">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-[#0A0A0A]/95 backdrop-blur-sm border-b border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => handleNavigate("home")}
              className="flex items-center gap-3 text-left hover:opacity-90 transition-opacity focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0ea5e9] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0A0A] rounded-lg"
            >
              <img src={logo} alt="Dobble Tap" className="h-8 w-8" />
              <span className="text-lg font-bold text-white">Dobble Tap</span>
            </button>
            {canAccessAdminView && (
              <button
                onClick={handleSwitchToAdminView}
                className="ml-4 px-3 py-1 bg-blue-600/10 text-blue-400 text-xs font-bold rounded-full border border-blue-600/20 hover:bg-blue-600/20 transition-colors"
              >
                ADMIN
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            {session?.user?.id && (
              <Popover
                open={notificationOpen}
                onOpenChange={setNotificationOpen}
              >
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className="relative p-2 text-slate-400 hover:text-white transition-colors rounded-lg"
                    aria-label="Notifications"
                  >
                    <Bell className="w-6 h-6" />
                    <UnreadDot userId={session.user.id} />
                  </button>
                </PopoverTrigger>
                <PopoverContent
                  align="end"
                  side="bottom"
                  className="w-80 max-w-[calc(100vw-2rem)] max-h-[70vh] overflow-y-auto p-0 bg-[#0D0D0D] border-white/[0.06] rounded-xl shadow-xl"
                >
                  <div className="flex items-center justify-between p-3 border-b border-white/[0.06]">
                    <h2 className="text-sm font-semibold text-white">
                      Activity
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        clearAllActivities(session.user.id);
                        setNotificationOpen(false);
                      }}
                      className="text-[11px] font-medium text-slate-500 hover:text-white transition-colors"
                    >
                      Clear all
                    </button>
                  </div>
                  <div className="p-2">
                    {notificationOpen ? (
                      <Suspense
                        fallback={
                          <div className="space-y-2 p-1">
                            {[1, 2, 3].map((i) => (
                              <Skeleton
                                key={i}
                                className="h-14 rounded-lg bg-white/[0.06]"
                              />
                            ))}
                          </div>
                        }
                      >
                        <ActivityFeed
                          userId={session.user.id}
                          variant="dropdown"
                        />
                      </Suspense>
                    ) : null}
                  </div>
                  <div className="border-t border-white/[0.06] p-2">
                    <button
                      type="button"
                      onClick={() => {
                        setNotificationOpen(false);
                        handleNavigate("activity");
                      }}
                      className="w-full text-center text-xs font-medium text-slate-400 hover:text-white py-2 rounded-lg hover:bg-white/[0.04] transition-colors"
                    >
                      View all activity
                    </button>
                  </div>
                </PopoverContent>
              </Popover>
            )}
            <button
              onClick={() => setIsMobileNavOpen(true)}
              className="p-2 text-slate-400 hover:text-white transition-colors"
              aria-label="Open menu"
            >
              <Menu className="w-6 h-6" />
            </button>
          </div>
        </div>
      </header>

      <main>
        <ErrorBoundary>
          {isAuthenticated &&
            dataError &&
            currentScreen !== "campaign-detail" && (
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 flex flex-col items-center justify-center min-h-[40vh]">
                <div className="w-14 h-14 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center mb-4">
                  <AlertCircle className="w-7 h-7 text-red-400" />
                </div>
                <h2 className="text-lg font-semibold text-white mb-2">
                  Couldn’t load data
                </h2>
                <p className="text-sm text-slate-400 text-center max-w-md mb-6">
                  {dataError}
                </p>
                <button
                  type="button"
                  onClick={handleRetryLoad}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white text-black text-sm font-semibold hover:bg-white/90 transition-colors"
                >
                  <RefreshCw className="w-4 h-4" /> Try again
                </button>
              </div>
            )}

          {isAuthenticated &&
            !dataError &&
            dataLoading &&
            !initialLoadDone.current &&
            currentScreen !== "home" &&
            currentScreen !== "campaign-detail" && (
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
                <div className="flex items-center gap-3">
                  <Loader2 className="w-5 h-5 text-slate-400 animate-spin" />
                  <span className="text-sm text-slate-400">Loading…</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Skeleton className="h-32 bg-white/[0.06] rounded-xl" />
                  <Skeleton className="h-32 bg-white/[0.06] rounded-xl" />
                  <Skeleton className="h-32 bg-white/[0.06] rounded-xl" />
                </div>
                <div className="space-y-3">
                  <Skeleton className="h-4 w-48 bg-white/[0.06] rounded" />
                  <Skeleton className="h-24 bg-white/[0.06] rounded-xl" />
                  <Skeleton className="h-24 bg-white/[0.06] rounded-xl" />
                </div>
              </div>
            )}

          <Suspense fallback={<SectionFallback />}>
            {(!isAuthenticated || !dataError) &&
              (!dataLoading ||
                initialLoadDone.current ||
                currentScreen === "home" ||
                currentScreen === "campaign-detail") && (
                <>
                  {currentScreen === "home" && (
                    <Home
                      walletBalance={walletBalance}
                      workSummary={workSummary}
                      engagementData={engagementData}
                      priorityItems={priorityItems}
                      accountType={accountType}
                      userDisplayName={
                        profile?.fullName || profile?.brandName || undefined
                      }
                      onViewOffers={() => {
                        setCampaignInitialTab("offers");
                        handleNavigate("campaigns");
                      }}
                      onViewNeedsAction={() => {
                        setCampaignInitialTab("needsAction");
                        handleNavigate("campaigns");
                      }}
                      onViewCampaigns={() => {
                        setCampaignInitialTab("active");
                        handleNavigate("campaigns");
                      }}
                      onHandlePriority={(item) => {
                        const c = (item as { campaignRef?: Campaign })
                          .campaignRef;
                        if (c) {
                          setSelectedCampaign(c);
                          setCurrentScreen("campaign-detail");
                        }
                      }}
                      onWithdraw={() => handleNavigate("wallet")}
                      onNavigateToWallet={() => handleNavigate("wallet")}
                      currency={currency}
                      profile={profile}
                      creatorProfile={creatorProfile}
                      creatorSocial={creatorSocial}
                      creatorPackages={creatorPackages}
                      bankAccount={bankAccount}
                      onNavigateToProfile={() => handleNavigate("profile")}
                      creatorTier={creatorTier ?? undefined}
                      tierProgress={tierProgress}
                    />
                  )}

                  {currentScreen === "campaigns" && (
                    <Campaigns
                      campaigns={campaigns}
                      walletBalance={walletBalance}
                      onViewCampaign={handleViewCampaign}
                      onWithdraw={() => handleNavigate("wallet")}
                      onNavigateToWallet={() => handleNavigate("wallet")}
                      onSeedDemo={handleSeedDemoOffers}
                      currency={currency}
                      initialTab={campaignInitialTab}
                    />
                  )}

                  {currentScreen === "wallet" && (
                    <Wallet
                      balance={walletBalance}
                      transactions={transactions}
                      hasMoreTransactions={hasMoreTransactions}
                      onLoadMoreTransactions={handleLoadMoreTransactions}
                      onWithdraw={handleWithdraw}
                      isAuthenticated={isAuthenticated}
                      currency={currency}
                      bankAccount={bankAccount}
                      onAddBankDetails={() => setCurrentScreen("profile")}
                      minWithdrawalAmount={minWithdrawalAmount}
                    />
                  )}

                  {currentScreen === "profile" && (
                    <Profile
                      referralData={referralData}
                      isAuthenticated={isAuthenticated}
                      onRequestAuth={(action) =>
                        console.log("Request auth:", action)
                      }
                      currency={currency}
                      onCurrencyChange={handleCurrencyChange}
                      profile={profile || undefined}
                      bankAccount={bankAccount}
                      onSaveProfile={handleSaveProfile}
                      onSaveBankAccount={handleSaveBank}
                      accountType={accountType}
                      creatorProfile={creatorProfile}
                      creatorSocial={creatorSocial}
                      creatorPackages={creatorPackages}
                      onRefreshCreatorProfile={() =>
                        setRefreshSeq((n) => n + 1)
                      }
                      userId={session?.user?.id ?? ""}
                      creatorId={session?.user?.id ?? ""}
                      onSaveCreatorProfile={handleSaveCreatorProfile}
                      role={role}
                      onLogout={handleToggleAuth}
                      onSwitchToAdmin={
                        canAccessAdminView ? handleSwitchToAdminView : undefined
                      }
                      emailVerified={
                        !!(
                          session?.user &&
                          "email_confirmed_at" in session.user &&
                          (session.user as { email_confirmed_at?: string })
                            .email_confirmed_at
                        )
                      }
                      onResendVerificationEmail={handleResendVerificationEmail}
                      creatorTier={creatorTier ?? undefined}
                      tierProgress={tierProgress}
                    />
                  )}

                  {currentScreen === "insights" && (
                    <Insights
                      stats={insightsStats}
                      posts={insightsPosts}
                      engagementData={engagementData}
                      currency={currency}
                    />
                  )}

                  {currentScreen === "activity" && session?.user?.id && (
                    <ActivityFeed
                      userId={session.user.id}
                      variant="page"
                      onNavigateToCampaign={(campaignId) => {
                        const c = campaigns.find(
                          (c) =>
                            c.campaignId === campaignId || c.id === campaignId,
                        );
                        if (c) {
                          setSelectedCampaign(c);
                          setCurrentScreen("campaign-detail");
                        }
                      }}
                      onClearAll={() => clearAllActivities(session.user.id)}
                    />
                  )}

                  {currentScreen === "creator-requests" && (
                    <div className="min-h-screen bg-[#0A0A0A]">
                      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
                        <CreatorRequestsList
                          userId={session?.user?.id ?? ""}
                          onRequestsUpdated={() => setRefreshSeq((n) => n + 1)}
                          onPendingCountChange={setCreatorRequestPendingCount}
                        />
                      </div>
                    </div>
                  )}

                  {currentScreen === "campaign-detail" && selectedCampaign && (
                    <CampaignDetail
                      campaign={selectedCampaign}
                      onBack={() => setCurrentScreen("campaigns")}
                      onAccept={handleAcceptOffer}
                      onDecline={handleDeclineOffer}
                      onUploadSubmit={handleSubmitForReview}
                      onFeedbackUpload={() => {}}
                      onPostConfirm={handlePostConfirm}
                      onDemoApprove={handleDemoApprove}
                      onSmPanelSubmit={handleSmPanelSubmit}
                      creatorSocial={creatorSocial}
                      currency={currency}
                    />
                  )}
                </>
              )}
          </Suspense>
        </ErrorBoundary>
      </main>

      {currentScreen !== "campaign-detail" && (
        <MobileBottomNav
          currentScreen={currentScreen}
          accountType={accountType}
          onNavigate={handleNavigate}
        />
      )}

      {hasLoadedMobileNav && (
        <Suspense fallback={null}>
          <MobileNav
            isOpen={isMobileNavOpen}
            onClose={() => setIsMobileNavOpen(false)}
            currentScreen={currentScreen}
            accountType={accountType}
            onNavigate={handleNavigate}
            isAuthenticated={isAuthenticated}
            onToggleAuth={handleToggleAuth}
            role={canAccessAdminView ? "admin" : role}
            onNavigateToAdmin={
              canAccessAdminView ? handleSwitchToAdminView : undefined
            }
            pendingRequestsCount={creatorRequestPendingCount}
          />
        </Suspense>
      )}
    </div>
  );

  // Role resolves synchronously from JWT user_metadata in applySession(),
  // so we can skip the /auth/handoff intermediate and go directly to the right path.
  const authenticatedEntryRedirect = <Navigate to={authenticatedHomePath} replace />;
  const authenticatedRedirect = <Navigate to={authenticatedHomePath} replace />;
  const authHandoffElement = !isAuthenticated ? (
    <Navigate to="/login" replace />
  ) : roleError ? (
    <RoleResolutionError
      message={roleError}
      onRetry={handleRetryRoleResolve}
    />
  ) : isRoleResolved ? (
    authenticatedRedirect
  ) : (
    <FullScreenLoader label="Loading your workspace..." />
  );

  return (
    <>
      <Suspense fallback={<FullScreenLoader />}>
        <Routes>
          <Route
            path="/login"
            element={
              isAuthenticated ? (
                authenticatedEntryRedirect
              ) : (
                <LoginPage onSwitchToSignup={switchToSignup} />
              )
            }
          />
          <Route
            path="/signup"
            element={
              isAuthenticated ? (
                authenticatedEntryRedirect
              ) : signupStep === 1 ? (
                <SignupAccountPage
                  onComplete={handleAccountComplete}
                  onSwitchToLogin={switchToLogin}
                />
              ) : signupStep === 2 ? (
                <SignupSocialPage
                  initialProfiles={socialProfiles}
                  onComplete={handleSocialComplete}
                  onBack={handleBackSignup}
                />
              ) : signupStep === 3 ? (
                <SignupPayoutPage
                  onComplete={handlePayoutComplete}
                  onBack={handleBackSignup}
                />
              ) : (
                <SignupSuccessPage
                  email={accountData?.email ?? ""}
                  onContinueToLogin={switchToLogin}
                />
              )
            }
          />
          <Route path="/auth/handoff" element={authHandoffElement} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/join/:code" element={<JoinRedirect />} />
          <Route path="/execute" element={<ExecuteFromDTTracker />} />
          <Route path="/community/join/:token" element={<CommunityJoin />} />
          <Route
            path="/creator-requests"
            element={<Navigate to="/app/requests" replace />}
          />
          <Route
            path="/admin/*"
            element={
              <AdminRouteGuard
                pathname={location.pathname}
                sessionLoading={sessionLoading}
                isAuthenticated={isAuthenticated}
                roleLoading={roleLoading}
                roleError={roleError}
                role={role}
                allowAdminAccess={canAccessAdminView}
                onRetryRoleResolve={handleRetryRoleResolve}
              >
                {adminView}
              </AdminRouteGuard>
            }
          />
          <Route
            path="/app/*"
            element={
              <CreatorRouteGuard
                sessionLoading={sessionLoading}
                isAuthenticated={isAuthenticated}
                roleLoading={roleLoading}
                roleError={roleError}
                role={role}
                onRetryRoleResolve={handleRetryRoleResolve}
                accountType={accountType}
                currentScreen={currentScreen}
                setCurrentScreen={setCurrentScreen}
                dataLoading={dataLoading}
                dataError={dataError}
                campaignsCount={campaigns.length}
                refreshSeq={refreshSeq}
              >
                {creatorView}
              </CreatorRouteGuard>
            }
          />
          <Route
            path="/"
            element={
              isAuthenticated ? (
                authenticatedEntryRedirect
              ) : (
                <HeroPage />
              )
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <Toaster richColors position="top-center" />
    </>
  );
}
