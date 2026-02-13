import React, { useEffect, useState } from "react";
import {
  Settings,
  DollarSign,
  Key,
  Shield,
  Check,
  X,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle,
} from "lucide-react";
import { supabase } from "../../utils/supabase/client";
import { toast } from "sonner";

interface PlatformSettings {
  platform_fee_percentage: number;
  min_withdrawal_amount: number;
  auto_approval_threshold: number;
  tiktok_api_configured: boolean;
  instagram_api_configured: boolean;
  youtube_api_configured: boolean;
  dttracker_api_configured: boolean;
}

interface APICredential {
  key: string;
  label: string;
  description: string;
  masked?: boolean;
}

const ADMIN_FUNCTION_BASE = `${
  import.meta.env.VITE_SUPABASE_URL
}/functions/v1/make-server-8061e72e`;
const ADMIN_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? "";

export const AdminSettings: React.FC = () => {
  const [activeTab, setActiveTab] = useState<"platform" | "api" | "security">(
    "platform"
  );
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<PlatformSettings>({
    platform_fee_percentage: 15,
    min_withdrawal_amount: 5000,
    auto_approval_threshold: 80,
    tiktok_api_configured: false,
    instagram_api_configured: false,
    youtube_api_configured: false,
    dttracker_api_configured: false,
  });

  const [apiCredentials, setApiCredentials] = useState<
    Record<string, { value: string; visible: boolean }>
  >({
    TIKTOK_API_KEY: { value: "", visible: false },
    INSTAGRAM_ACCESS_TOKEN: { value: "", visible: false },
    YOUTUBE_API_KEY: { value: "", visible: false },
    DTTRACKER_API_URL: { value: "", visible: false },
    DTTRACKER_API_KEY: { value: "", visible: false },
    CRON_SECRET: { value: "", visible: false },
  });

  const [testingAPI, setTestingAPI] = useState<string | null>(null);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    setLoading(true);
    try {
      // Fetch admin_platform key (key/value schema)
      const { data: settingsData, error: settingsError } = await supabase
        .from("platform_settings")
        .select("value")
        .eq("key", "admin_platform")
        .maybeSingle();

      if (settingsError) throw settingsError;

      const v = (settingsData?.value || {}) as Record<string, number | undefined>;
      setSettings((prev) => ({
        ...prev,
        platform_fee_percentage: v.platform_fee_percentage ?? 15,
        min_withdrawal_amount: v.min_withdrawal_amount ?? 5000,
        auto_approval_threshold: v.auto_approval_threshold ?? 80,
      }));

      // Check API configuration status
      await checkAPIStatus();
    } catch (error) {
      console.error("Failed to fetch settings:", error);
      toast.error("Failed to load settings");
    } finally {
      setLoading(false);
    }
  };

  const checkAPIStatus = async () => {
    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session?.access_token) return;

      const response = await fetch(`${ADMIN_FUNCTION_BASE}/admin/api-status`, {
        headers: {
          Authorization: `Bearer ${data.session.access_token}`,
          apikey: ADMIN_ANON_KEY,
        },
      });

      if (response.ok) {
        const status = await response.json();
        setSettings((prev) => ({
          ...prev,
          tiktok_api_configured: status.tiktok || false,
          instagram_api_configured: status.instagram || false,
          youtube_api_configured: status.youtube || false,
          dttracker_api_configured: status.dttracker || false,
        }));
      }
    } catch (error) {
      console.error("Failed to check API status:", error);
    }
  };

  const handleSaveSettings = async () => {
    setSaving(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) {
        toast.error("Not authenticated");
        return;
      }
      const res = await fetch(`${ADMIN_FUNCTION_BASE}/admin/settings/platform`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          apikey: ADMIN_ANON_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          platform_fee_percentage: settings.platform_fee_percentage,
          min_withdrawal_amount: settings.min_withdrawal_amount,
          auto_approval_threshold: settings.auto_approval_threshold,
        }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(result?.error ?? "Failed to save settings");
      toast.success("Settings saved successfully");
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
      const { data } = await supabase.auth.getSession();
      if (!data.session?.access_token) {
        toast.error("Not authenticated");
        return;
      }

      const response = await fetch(
        `${ADMIN_FUNCTION_BASE}/admin/test-api/${apiType}`,
        {
          headers: {
            Authorization: `Bearer ${data.session.access_token}`,
            apikey: ADMIN_ANON_KEY,
          },
        }
      );

      const result = await response.json();

      if (response.ok && result.success) {
        toast.success(`${apiType} API is working correctly`);
      } else {
        toast.error(
          result.error || `${apiType} API test failed`
        );
      }
    } catch (error) {
      console.error(`Failed to test ${apiType} API:`, error);
      toast.error(`Failed to test ${apiType} API`);
    } finally {
      setTestingAPI(null);
    }
  };

  const toggleVisibility = (key: string) => {
    setApiCredentials((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        visible: !prev[key].visible,
      },
    }));
  };

  const apiCredentialsList: APICredential[] = [
    {
      key: "TIKTOK_API_KEY",
      label: "TikTok API Key",
      description: "TikTok Research API access token",
    },
    {
      key: "INSTAGRAM_ACCESS_TOKEN",
      label: "Instagram Access Token",
      description: "Long-lived Instagram Graph API token",
    },
    {
      key: "YOUTUBE_API_KEY",
      label: "YouTube API Key",
      description: "YouTube Data API v3 key",
    },
    {
      key: "DTTRACKER_API_URL",
      label: "DTTracker API URL",
      description: "Base URL for DTTracker API",
    },
    {
      key: "DTTRACKER_API_KEY",
      label: "DTTracker API Key",
      description: "Authorization key for DTTracker",
    },
    {
      key: "CRON_SECRET",
      label: "Cron Secret",
      description: "Secret for authenticating cron jobs",
    },
  ];

  const getStatusBadge = (configured: boolean) => {
    if (configured) {
      return (
        <span className="flex items-center gap-1.5 px-2 py-1 rounded text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
          <CheckCircle className="w-3.5 h-3.5" />
          Configured
        </span>
      );
    }
    return (
      <span className="flex items-center gap-1.5 px-2 py-1 rounded text-xs font-medium bg-amber-500/10 text-amber-400 border border-amber-500/20">
        <AlertCircle className="w-3.5 h-3.5" />
        Not Configured
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold mb-1">Platform Settings</h1>
        <p className="text-sm text-slate-400">
          Configure platform fees, API credentials, and security settings
        </p>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-6 border-b border-white/10">
        <button
          onClick={() => setActiveTab("platform")}
          className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 -mb-px transition-colors ${
            activeTab === "platform"
              ? "text-white border-blue-500"
              : "text-slate-400 border-transparent hover:text-white"
          }`}
        >
          <DollarSign className="w-4 h-4" />
          Platform Settings
        </button>
        <button
          onClick={() => setActiveTab("api")}
          className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 -mb-px transition-colors ${
            activeTab === "api"
              ? "text-white border-blue-500"
              : "text-slate-400 border-transparent hover:text-white"
          }`}
        >
          <Key className="w-4 h-4" />
          API Credentials
        </button>
        <button
          onClick={() => setActiveTab("security")}
          className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 -mb-px transition-colors ${
            activeTab === "security"
              ? "text-white border-blue-500"
              : "text-slate-400 border-transparent hover:text-white"
          }`}
        >
          <Shield className="w-4 h-4" />
          Security
        </button>
      </div>

      {/* Platform Settings Tab */}
      {activeTab === "platform" && (
        <div className="space-y-6">
          <div className="bg-white/5 border border-white/10 rounded-lg p-6">
            <h3 className="text-lg font-semibold mb-4">Platform Fees</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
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
                      setSettings({
                        ...settings,
                        platform_fee_percentage: parseFloat(e.target.value) || 0,
                      })
                    }
                    className="w-32 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white"
                  />
                  <span className="text-sm text-slate-400">%</span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Fee charged on all creator earnings
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Minimum Withdrawal Amount
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min="0"
                    step="100"
                    value={settings.min_withdrawal_amount}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        min_withdrawal_amount: parseInt(e.target.value) || 0,
                      })
                    }
                    className="w-32 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white"
                  />
                  <span className="text-sm text-slate-400">NGN</span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Minimum amount creators can withdraw
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Auto-Approval Threshold
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={settings.auto_approval_threshold}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        auto_approval_threshold: parseInt(e.target.value) || 0,
                      })
                    }
                    className="w-32 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white"
                  />
                  <span className="text-sm text-slate-400">%</span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Verification confidence score for auto-approval (0 = disabled)
                </p>
              </div>
            </div>

            <div className="mt-6 pt-6 border-t border-white/10">
              <button
                onClick={handleSaveSettings}
                disabled={saving}
                className="px-6 py-2 rounded-lg bg-blue-500 text-white font-medium hover:bg-blue-600 disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* API Credentials Tab */}
      {activeTab === "api" && (
        <div className="space-y-6">
          {/* API Status Overview */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white/5 border border-white/10 rounded-lg p-4">
              <p className="text-xs text-slate-400 mb-2">TikTok API</p>
              {getStatusBadge(settings.tiktok_api_configured)}
            </div>
            <div className="bg-white/5 border border-white/10 rounded-lg p-4">
              <p className="text-xs text-slate-400 mb-2">Instagram API</p>
              {getStatusBadge(settings.instagram_api_configured)}
            </div>
            <div className="bg-white/5 border border-white/10 rounded-lg p-4">
              <p className="text-xs text-slate-400 mb-2">YouTube API</p>
              {getStatusBadge(settings.youtube_api_configured)}
            </div>
            <div className="bg-white/5 border border-white/10 rounded-lg p-4">
              <p className="text-xs text-slate-400 mb-2">DTTracker API</p>
              {getStatusBadge(settings.dttracker_api_configured)}
            </div>
          </div>

          {/* API Credentials */}
          <div className="bg-white/5 border border-white/10 rounded-lg p-6">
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

            <div className="space-y-4">
              {apiCredentialsList.map((cred) => (
                <div
                  key={cred.key}
                  className="flex items-center justify-between p-4 bg-white/5 border border-white/10 rounded-lg"
                >
                  <div>
                    <p className="font-medium text-white">{cred.label}</p>
                    <p className="text-xs text-slate-400">{cred.description}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {cred.key.includes("API") && (
                      <button
                        onClick={() =>
                          handleTestAPI(cred.key.toLowerCase().split("_")[0])
                        }
                        disabled={testingAPI !== null}
                        className="px-3 py-1.5 rounded-lg bg-white/10 border border-white/10 text-sm font-medium text-slate-300 hover:bg-white/20 disabled:opacity-50"
                      >
                        {testingAPI === cred.key.toLowerCase().split("_")[0]
                          ? "Testing..."
                          : "Test"}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 pt-6 border-t border-white/10">
              <p className="text-sm text-slate-400 mb-3">
                To configure API credentials, use the Supabase CLI:
              </p>
              <pre className="bg-black/30 rounded-lg p-3 text-xs text-slate-300 overflow-x-auto">
                supabase secrets set TIKTOK_API_KEY=your_key_here{"\n"}
                supabase secrets set INSTAGRAM_ACCESS_TOKEN=your_token_here{"\n"}
                supabase secrets set YOUTUBE_API_KEY=your_key_here
              </pre>
              <p className="text-xs text-slate-500 mt-3">
                See{" "}
                <a
                  href="/API_CREDENTIALS_SETUP.md"
                  className="text-blue-400 hover:underline"
                >
                  API_CREDENTIALS_SETUP.md
                </a>{" "}
                for detailed instructions
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Security Tab */}
      {activeTab === "security" && (
        <div className="space-y-6">
          <div className="bg-white/5 border border-white/10 rounded-lg p-6">
            <h3 className="text-lg font-semibold mb-4">Security Settings</h3>
            <div className="space-y-6">
              <div>
                <h4 className="font-medium text-white mb-2">Cron Job Security</h4>
                <p className="text-sm text-slate-400 mb-3">
                  Protect automated sync queue processing with a secret key
                </p>
                <div className="bg-white/5 border border-white/10 rounded-lg p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium text-white mb-1">
                        CRON_SECRET
                      </p>
                      <p className="text-xs text-slate-400">
                        Required for sync queue cron endpoint authentication
                      </p>
                    </div>
                    {getStatusBadge(true)}
                  </div>
                </div>
              </div>

              <div>
                <h4 className="font-medium text-white mb-2">
                  Row Level Security
                </h4>
                <p className="text-sm text-slate-400 mb-3">
                  All database tables use RLS policies for access control
                </p>
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm text-emerald-400">
                    <Check className="w-4 h-4" />
                    Admin users can access all data
                  </div>
                  <div className="flex items-center gap-2 text-sm text-emerald-400">
                    <Check className="w-4 h-4" />
                    Creators can only access their own data
                  </div>
                  <div className="flex items-center gap-2 text-sm text-emerald-400">
                    <Check className="w-4 h-4" />
                    Service role bypasses RLS for Edge Functions
                  </div>
                </div>
              </div>

              <div>
                <h4 className="font-medium text-white mb-2">Best Practices</h4>
                <ul className="space-y-2 text-sm text-slate-400">
                  <li className="flex items-start gap-2">
                    <span className="text-blue-400">•</span>
                    Never commit API credentials to version control
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-blue-400">•</span>
                    Rotate API keys regularly
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-blue-400">•</span>
                    Monitor API usage and set up alerts
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-blue-400">•</span>
                    Review admin user list periodically
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-blue-400">•</span>
                    Keep Supabase Edge Functions updated
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
