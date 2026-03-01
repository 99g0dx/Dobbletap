import React, { useState } from "react";
import {
  DollarSign,
  Key,
  Shield,
  Check,
  AlertCircle,
  CheckCircle,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { motion } from "motion/react";
import { toast } from "sonner";
import {
  useAdminSettings,
  adminFetch,
  type PlatformSettings,
} from "../../hooks/useAdminData";
import { FormSkeleton } from "./AdminSkeletons";

const fadeUp = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.25 },
};

interface APICredential {
  key: string;
  label: string;
  description: string;
}

const apiCredentialsList: APICredential[] = [
  { key: "TIKTOK_API_KEY", label: "TikTok API Key", description: "TikTok Research API access token" },
  { key: "INSTAGRAM_ACCESS_TOKEN", label: "Instagram Access Token", description: "Long-lived Instagram Graph API token" },
  { key: "YOUTUBE_API_KEY", label: "YouTube API Key", description: "YouTube Data API v3 key" },
  { key: "DTTRACKER_API_URL", label: "DTTracker API URL", description: "Base URL for DTTracker API" },
  { key: "DTTRACKER_API_KEY", label: "DTTracker API Key", description: "Authorization key for DTTracker" },
  { key: "CRON_SECRET", label: "Cron Secret", description: "Secret for authenticating cron jobs" },
];

const TABS = [
  { id: "platform" as const, label: "Platform Settings", icon: DollarSign },
  { id: "api" as const, label: "API Credentials", icon: Key },
  { id: "security" as const, label: "Security", icon: Shield },
];

export const AdminSettings: React.FC = () => {
  const { data: savedSettings, isLoading, isFetching, refetch } = useAdminSettings();
  const refreshing = isLoading || isFetching;
  const [activeTab, setActiveTab] = useState<"platform" | "api" | "security">("platform");
  const [saving, setSaving] = useState(false);
  const [testingAPI, setTestingAPI] = useState<string | null>(null);
  const [localSettings, setLocalSettings] = useState<Partial<PlatformSettings>>({});

  // Merge saved + local edits
  const settings: PlatformSettings = {
    platform_fee_percentage: localSettings.platform_fee_percentage ?? savedSettings?.platform_fee_percentage ?? 15,
    min_withdrawal_amount: localSettings.min_withdrawal_amount ?? savedSettings?.min_withdrawal_amount ?? 5000,
    auto_approval_threshold: localSettings.auto_approval_threshold ?? savedSettings?.auto_approval_threshold ?? 80,
    tiktok_api_configured: savedSettings?.tiktok_api_configured ?? false,
    instagram_api_configured: savedSettings?.instagram_api_configured ?? false,
    youtube_api_configured: savedSettings?.youtube_api_configured ?? false,
    dttracker_api_configured: savedSettings?.dttracker_api_configured ?? false,
  };

  const handleSaveSettings = async () => {
    setSaving(true);
    try {
      await adminFetch("/admin/settings/platform", {
        method: "PATCH",
        body: JSON.stringify({
          platform_fee_percentage: settings.platform_fee_percentage,
          min_withdrawal_amount: settings.min_withdrawal_amount,
          auto_approval_threshold: settings.auto_approval_threshold,
        }),
      });
      toast.success("Platform settings saved successfully");
      setLocalSettings({});
      refetch();
    } catch (error) {
      console.error("Failed to save settings:", error);
      toast.error("Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const handleTestAPI = async (apiType: string) => {
    setTestingAPI(apiType);
    try {
      const result = await adminFetch<{ success?: boolean; error?: string }>(
        `/admin/test-api/${apiType}`,
      );
      if (result.success) {
        toast.success(`${apiType} API is working correctly`);
      } else {
        toast.error(result.error || `${apiType} API test failed`);
      }
    } catch (error) {
      console.error(`Failed to test ${apiType} API:`, error);
      toast.error(`Failed to test ${apiType} API`);
    } finally {
      setTestingAPI(null);
    }
  };

  const getStatusBadge = (configured: boolean) => {
    if (configured) {
      return (
        <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
          <CheckCircle className="w-3.5 h-3.5" />
          Configured
        </span>
      );
    }
    return (
      <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-amber-500/10 text-amber-400 border border-amber-500/20">
        <AlertCircle className="w-3.5 h-3.5" />
        Not Configured
      </span>
    );
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight hidden lg:block">Platform Settings</h1>
          <p className="text-sm text-white/40 mt-0 lg:mt-1 hidden lg:block">
            Configure platform fees, API credentials, and security settings.
          </p>
        </div>
      </div>

      {/* Tabs + Refresh */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.06] min-h-[44px]">
        <div className="flex items-end gap-4 sm:gap-6 overflow-x-auto no-scrollbar pb-px flex-1 min-w-0">
          {TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              type="button"
              className={`flex items-center justify-center gap-2 px-1 py-3 pb-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap flex-shrink-0 min-h-[44px] touch-manipulation outline-none focus-visible:outline-none focus-visible:border-b-blue-500 ${
                activeTab === tab.id
                  ? "text-white border-blue-500"
                  : "text-white/40 border-transparent hover:text-white/60"
              }`}
            >
              <Icon className="w-4 h-4 flex-shrink-0" aria-hidden />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
        </div>
        <button
          type="button"
          onClick={() => void refetch()}
          disabled={refreshing}
          className="inline-flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/40 border border-white/[0.08] px-4 py-2.5 rounded-lg hover:border-white/20 hover:text-white/60 disabled:opacity-40 flex-shrink-0 min-h-[44px] transition-all"
        >
          {refreshing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
          {refreshing ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      {/* Platform Settings Tab */}
      {activeTab === "platform" && (
        isLoading ? (
          <FormSkeleton />
        ) : (
          <motion.div {...fadeUp} className="space-y-6">
            <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-6">
              <h3 className="text-lg font-semibold mb-5">Platform Fees</h3>
              <div className="space-y-5">
                <div>
                  <label className="block text-xs uppercase tracking-wide text-white/40 font-medium mb-2">
                    Platform Fee Percentage
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.1"
                      value={settings.platform_fee_percentage}
                      onChange={(e) =>
                        setLocalSettings((prev) => ({
                          ...prev,
                          platform_fee_percentage: parseFloat(e.target.value) || 0,
                        }))
                      }
                      className="w-32 bg-white/5 border border-white/[0.08] rounded-lg px-3 py-2.5 text-sm text-white focus:ring-2 focus:ring-white/20 transition-all"
                    />
                    <span className="text-sm text-white/30">%</span>
                  </div>
                  <p className="text-xs text-white/25 mt-1.5">Fee charged on all creator earnings</p>
                </div>

                <div>
                  <label className="block text-xs uppercase tracking-wide text-white/40 font-medium mb-2">
                    Minimum Withdrawal Amount
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="number"
                      min="0"
                      step="100"
                      value={settings.min_withdrawal_amount}
                      onChange={(e) =>
                        setLocalSettings((prev) => ({
                          ...prev,
                          min_withdrawal_amount: parseInt(e.target.value) || 0,
                        }))
                      }
                      className="w-32 bg-white/5 border border-white/[0.08] rounded-lg px-3 py-2.5 text-sm text-white focus:ring-2 focus:ring-white/20 transition-all"
                    />
                    <span className="text-sm text-white/30">NGN</span>
                  </div>
                  <p className="text-xs text-white/25 mt-1.5">Minimum amount creators can withdraw</p>
                </div>

                <div>
                  <label className="block text-xs uppercase tracking-wide text-white/40 font-medium mb-2">
                    Auto-Approval Threshold
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={settings.auto_approval_threshold}
                      onChange={(e) =>
                        setLocalSettings((prev) => ({
                          ...prev,
                          auto_approval_threshold: parseInt(e.target.value) || 0,
                        }))
                      }
                      className="w-32 bg-white/5 border border-white/[0.08] rounded-lg px-3 py-2.5 text-sm text-white focus:ring-2 focus:ring-white/20 transition-all"
                    />
                    <span className="text-sm text-white/30">%</span>
                  </div>
                  <p className="text-xs text-white/25 mt-1.5">
                    Verification confidence score for auto-approval (0 = disabled)
                  </p>
                </div>
              </div>

              <div className="mt-6 pt-6 border-t border-white/[0.06]">
                <button
                  onClick={handleSaveSettings}
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-blue-500 text-white font-medium hover:bg-blue-600 disabled:opacity-50 transition-colors"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Saving…
                    </>
                  ) : (
                    "Save Platform Settings"
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        )
      )}

      {/* API Credentials Tab */}
      {activeTab === "api" && (
        <motion.div {...fadeUp} className="space-y-6">
          {/* API Status Overview */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: "TikTok API", configured: settings.tiktok_api_configured },
              { label: "Instagram API", configured: settings.instagram_api_configured },
              { label: "YouTube API", configured: settings.youtube_api_configured },
              { label: "DTTracker API", configured: settings.dttracker_api_configured },
            ].map((api) => (
              <div
                key={api.label}
                className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-4 hover:bg-white/[0.04] transition-colors"
              >
                <p className="text-xs text-white/40 mb-2.5">{api.label}</p>
                {getStatusBadge(api.configured)}
              </div>
            ))}
          </div>

          {/* API Credentials */}
          <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-6">
            <h3 className="text-lg font-semibold mb-4">API Credentials</h3>
            <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-4 mb-6">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm text-blue-300 font-medium mb-1">
                    Credentials are stored in Supabase Edge Function secrets
                  </p>
                  <p className="text-xs text-blue-400/80">
                    Use the Supabase CLI or Dashboard to manage credentials securely.
                    Values cannot be retrieved after being set.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              {apiCredentialsList.map((cred) => (
                <div
                  key={cred.key}
                  className="flex items-center justify-between p-4 bg-white/[0.03] border border-white/[0.06] rounded-xl hover:bg-white/[0.04] transition-colors"
                >
                  <div>
                    <p className="font-medium text-white text-sm">{cred.label}</p>
                    <p className="text-xs text-white/30 mt-0.5">{cred.description}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {cred.key.includes("API") && (
                      <button
                        onClick={() => handleTestAPI(cred.key.toLowerCase().split("_")[0])}
                        disabled={testingAPI !== null}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 border border-white/[0.08] text-xs font-medium text-slate-300 hover:bg-white/20 disabled:opacity-50 transition-colors"
                      >
                        {testingAPI === cred.key.toLowerCase().split("_")[0] ? (
                          <>
                            <Loader2 className="w-3 h-3 animate-spin" />
                            Testing…
                          </>
                        ) : (
                          "Test Connection"
                        )}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 pt-6 border-t border-white/[0.06]">
              <p className="text-sm text-white/40 mb-3">
                To configure API credentials, use the Supabase CLI:
              </p>
              <pre className="bg-black/30 rounded-lg p-3 text-xs text-slate-300 overflow-x-auto">
                supabase secrets set TIKTOK_API_KEY=your_key_here{"\n"}
                supabase secrets set INSTAGRAM_ACCESS_TOKEN=your_token_here{"\n"}
                supabase secrets set YOUTUBE_API_KEY=your_key_here
              </pre>
            </div>
          </div>
        </motion.div>
      )}

      {/* Security Tab */}
      {activeTab === "security" && (
        <motion.div {...fadeUp} className="space-y-6">
          <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-6">
            <h3 className="text-lg font-semibold mb-5">Security Settings</h3>
            <div className="space-y-6">
              <div>
                <h4 className="text-sm font-medium text-white mb-2">Cron Job Security</h4>
                <p className="text-xs text-white/40 mb-3">
                  Protect automated sync queue processing with a secret key
                </p>
                <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium text-white mb-1">CRON_SECRET</p>
                      <p className="text-xs text-white/30">
                        Required for sync queue cron endpoint authentication
                      </p>
                    </div>
                    {getStatusBadge(true)}
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-medium text-white mb-2">Row Level Security</h4>
                <p className="text-xs text-white/40 mb-3">
                  All database tables use RLS policies for access control
                </p>
                <div className="space-y-2">
                  {[
                    "Admin users can access all data",
                    "Creators can only access their own data",
                    "Service role bypasses RLS for Edge Functions",
                  ].map((text) => (
                    <div key={text} className="flex items-center gap-2 text-sm text-emerald-400">
                      <Check className="w-4 h-4 flex-shrink-0" />
                      {text}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="text-sm font-medium text-white mb-2">Best Practices</h4>
                <ul className="space-y-2 text-sm text-white/40">
                  {[
                    "Never commit API credentials to version control",
                    "Rotate API keys regularly",
                    "Monitor API usage and set up alerts",
                    "Review admin user list periodically",
                    "Keep Supabase Edge Functions updated",
                  ].map((text) => (
                    <li key={text} className="flex items-start gap-2">
                      <span className="text-blue-400 mt-0.5">·</span>
                      {text}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
};
