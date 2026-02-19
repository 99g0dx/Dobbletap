/**
 * Public community join page.
 * Route: /community/join/:token
 *
 * Path A — existing Dobble Tap user: email → handle discovery → confirm & join
 * Path B — new user: fill form → redirect to DT signup
 *
 * Steps: choose_path → (verify_dt | signup) → confirm_handle → submitting → success | redirecting
 */

import { useState } from "react";
import { useParams } from "react-router-dom";
import {
  Loader2,
  Users,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ChevronLeft,
} from "lucide-react";
import { toast } from "sonner";
import logo from "figma:asset/fcad7446971be733d3427a6b22f8f64253529daf.png";
import { useCommunityInviteByToken, useVerifyDobbleTapUser } from "@/hooks/useCommunityInvite";
import { joinCommunity, type DobbleTapVerifyResult } from "@/lib/api/community-invite";

type JoinStep =
  | "choose_path"
  | "verify_dt"
  | "confirm_handle"
  | "signup"
  | "submitting"
  | "success"
  | "redirecting";

const PLATFORMS: Array<{ id: string; label: string }> = [
  { id: "tiktok", label: "TikTok" },
  { id: "instagram", label: "Instagram" },
  { id: "youtube", label: "YouTube" },
];

const platformLabel = (id: string) =>
  PLATFORMS.find((p) => p.id === id)?.label ?? id;

export function CommunityJoin() {
  const { token } = useParams<{ token: string }>();
  const { data: invite, loading: inviteLoading, error: inviteError } =
    useCommunityInviteByToken(token);
  const { verify: verifyDt, loading: dtLoading } = useVerifyDobbleTapUser();

  const [step, setStep] = useState<JoinStep>("choose_path");

  // Path A state
  const [dtEmail, setDtEmail] = useState("");
  const [dtResult, setDtResult] = useState<DobbleTapVerifyResult | null>(null);
  const [dtError, setDtError] = useState("");
  const [selectedHandleIdx, setSelectedHandleIdx] = useState(0);

  // Path B state
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [handle, setHandle] = useState("");
  const [platform, setPlatform] = useState("tiktok");
  const [phone, setPhone] = useState("");

  // Shared result state
  const [successMessage, setSuccessMessage] = useState("");
  const [redirectUrl, setRedirectUrl] = useState("");

  const brandName = invite?.brand_name ?? "Community";
  const isInvalid = !inviteLoading && (inviteError || !invite?.valid);

  // ---- Path A: verify email ----
  const handleVerifyDt = async () => {
    if (!dtEmail || !token) return;
    setDtError("");
    try {
      const result = await verifyDt(token, dtEmail);
      if (result.found && result.handles?.length) {
        setDtResult(result);
        setSelectedHandleIdx(0);
        setStep("confirm_handle");
      } else {
        setDtError("No Dobble Tap account found with that email.");
      }
    } catch (e) {
      setDtError(e instanceof Error ? e.message : "Verification failed");
    }
  };

  // ---- Path A: confirm handle and join ----
  const handleConfirmAndJoin = async () => {
    if (!token || !dtResult?.handles) return;
    const selected = dtResult.handles[selectedHandleIdx];
    setStep("submitting");
    try {
      const result = await joinCommunity({
        invite_token: token,
        email: dtEmail,
        handle: selected.handle,
        platform: selected.platform,
        dobble_tap_user_id: dtResult.dobble_tap_user_id ?? null,
      });
      if (result.redirect_url) {
        setRedirectUrl(result.redirect_url);
        setStep("redirecting");
        setTimeout(() => {
          window.location.href = result.redirect_url!;
        }, 3000);
      } else {
        setSuccessMessage("You've been added to the community!");
        setStep("success");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to join");
      setStep("confirm_handle");
    }
  };

  // ---- Path B: signup form submit ----
  const handleJoin = async () => {
    if (!token) return;
    if (!handle) {
      toast.error("Handle is required");
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error("Please enter a valid email");
      return;
    }
    setStep("submitting");
    try {
      const result = await joinCommunity({
        invite_token: token,
        name,
        email,
        handle,
        platform,
        phone: phone || undefined,
      });
      if (result.redirect_url) {
        setRedirectUrl(result.redirect_url);
        setStep("redirecting");
        setTimeout(() => {
          window.location.href = result.redirect_url!;
        }, 3000);
      } else {
        setSuccessMessage("You've been added to the community!");
        setStep("success");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to join");
      setStep("signup");
    }
  };

  // ---- Loading / invalid ----

  if (inviteLoading) {
    return (
      <div className="min-h-screen bg-[#0A0A0A] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
      </div>
    );
  }

  if (isInvalid) {
    return (
      <div className="min-h-screen bg-[#0A0A0A] flex items-center justify-center px-4">
        <div className="max-w-md w-full text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center mx-auto">
            <AlertCircle className="w-7 h-7 text-red-400" />
          </div>
          <h1 className="text-xl font-bold text-white">Invalid Invite Link</h1>
          <p className="text-sm text-slate-400">
            This invite link is no longer valid or has been revoked. Ask the
            community owner for a new link.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0A0A0A] flex items-center justify-center px-4 py-8">
      <div className="max-w-md w-full space-y-6">
        {/* Header */}
        <div className="text-center space-y-3">
          <img src={logo} alt="Dobble Tap" className="h-10 w-10 mx-auto" />
          <div>
            <h1 className="text-xl font-bold text-white">Join {brandName}</h1>
            <p className="text-sm text-slate-400 mt-1">
              You've been invited to join this community on Dobble Tap
            </p>
          </div>
        </div>

        {/* ── Success ── */}
        {step === "success" && (
          <div className="rounded-xl border border-green-500/20 bg-green-500/5 p-6 text-center space-y-3">
            <CheckCircle2 className="w-12 h-12 text-green-400 mx-auto" />
            <h2 className="text-lg font-semibold text-white">Welcome!</h2>
            <p className="text-sm text-slate-300">{successMessage}</p>
            <a
              href="/login"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 transition-colors mt-2"
            >
              Open Dobble Tap <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        )}

        {/* ── Redirecting ── */}
        {step === "redirecting" && (
          <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-6 text-center space-y-3">
            <Loader2 className="w-10 h-10 text-blue-400 mx-auto animate-spin" />
            <h2 className="text-lg font-semibold text-white">You're in!</h2>
            <p className="text-sm text-slate-300">
              Redirecting you to create your Dobble Tap account…
            </p>
            <a
              href={redirectUrl}
              className="inline-flex items-center gap-2 text-blue-400 text-sm hover:text-blue-300 transition-colors"
            >
              Click here if not redirected <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>
        )}

        {/* ── Choose path ── */}
        {step === "choose_path" && (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => setStep("verify_dt")}
              className="w-full flex items-center justify-between px-4 py-4 rounded-xl border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06] transition-colors text-left"
            >
              <div>
                <p className="text-sm font-semibold text-white">
                  I have a Dobble Tap account
                </p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Verify with your email to join instantly
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 flex-shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                setDtResult(null); // Bug fix: clear stale verify result before Path B
                setStep("signup");
              }}
              className="w-full flex items-center justify-between px-4 py-4 rounded-xl border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06] transition-colors text-left"
            >
              <div>
                <p className="text-sm font-semibold text-white">
                  I'm new to Dobble Tap
                </p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Join the community and create an account
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 flex-shrink-0" />
            </button>
          </div>
        )}

        {/* ── Path A: verify email ── */}
        {step === "verify_dt" && (
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-5 space-y-4">
            <button
              type="button"
              onClick={() => { setDtError(""); setStep("choose_path"); }}
              className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Back
            </button>

            <div>
              <h2 className="text-sm font-semibold text-white">
                Enter your Dobble Tap email
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                We'll look up your account and show your linked handles.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Email
              </label>
              <input
                type="email"
                value={dtEmail}
                onChange={(e) => { setDtEmail(e.target.value); setDtError(""); }}
                onKeyDown={(e) => e.key === "Enter" && handleVerifyDt()}
                placeholder="your@email.com"
                className="w-full bg-white/[0.06] border border-white/[0.08] rounded-lg px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              {dtError && (
                <div className="mt-2 space-y-1">
                  <p className="text-xs text-red-400">{dtError}</p>
                  <button
                    type="button"
                    onClick={() => { setDtResult(null); setStep("signup"); }}
                    className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
                  >
                    Don't have an account? Sign up instead →
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleVerifyDt}
              disabled={!dtEmail || dtLoading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 transition-colors disabled:opacity-50"
            >
              {dtLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                "Find my account"
              )}
            </button>
          </div>
        )}

        {/* ── Path A: confirm handle ── */}
        {step === "confirm_handle" && dtResult?.handles && (
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-5 space-y-4">
            <button
              type="button"
              onClick={() => setStep("verify_dt")}
              className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Back
            </button>

            <div>
              <h2 className="text-sm font-semibold text-white">
                Select your handle
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                {dtEmail} · choose the handle to join with
              </p>
            </div>

            <div className="space-y-2">
              {dtResult.handles.map((h, i) => (
                <button
                  key={`${h.platform}-${h.handle}`}
                  type="button"
                  onClick={() => setSelectedHandleIdx(i)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg border transition-colors text-left ${
                    selectedHandleIdx === i
                      ? "border-blue-500 bg-blue-500/10"
                      : "border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06]"
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full border-2 flex-shrink-0 ${
                      selectedHandleIdx === i
                        ? "border-blue-500 bg-blue-500"
                        : "border-slate-500"
                    }`}
                  />
                  <div>
                    <p className="text-sm font-medium text-white">
                      @{h.handle}
                    </p>
                    <p className="text-xs text-slate-400">
                      {platformLabel(h.platform)}
                    </p>
                  </div>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => { setDtEmail(""); setDtResult(null); setStep("verify_dt"); }}
              className="text-xs text-slate-400 hover:text-white transition-colors"
            >
              Try a different email
            </button>

            <button
              type="button"
              onClick={handleConfirmAndJoin}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 transition-colors"
            >
              <Users className="w-4 h-4" />
              Join Community
            </button>
          </div>
        )}

        {/* ── Submitting spinner (Path A confirm in progress) ── */}
        {step === "submitting" && dtResult && (
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-5 flex items-center justify-center gap-3 text-slate-400 text-sm">
            <Loader2 className="w-5 h-5 animate-spin" />
            Joining community…
          </div>
        )}

        {/* ── Path B: signup form ── */}
        {(step === "signup" || (step === "submitting" && !dtResult)) && (
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-5 space-y-4">
            {step === "signup" && (
              <button
                type="button"
                onClick={() => setStep("choose_path")}
                className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Back
              </button>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your display name"
                  disabled={step === "submitting"}
                  className="w-full bg-white/[0.06] border border-white/[0.08] rounded-lg px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your@email.com"
                  disabled={step === "submitting"}
                  className="w-full bg-white/[0.06] border border-white/[0.08] rounded-lg px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-50"
                />
              </div>

              <div className="grid grid-cols-[1fr_auto] gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">
                    Handle <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={handle}
                    onChange={(e) => setHandle(e.target.value)}
                    placeholder="@username"
                    disabled={step === "submitting"}
                    className="w-full bg-white/[0.06] border border-white/[0.08] rounded-lg px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">
                    Platform <span className="text-red-400">*</span>
                  </label>
                  <select
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value)}
                    disabled={step === "submitting"}
                    className="h-[38px] bg-white/[0.06] border border-white/[0.08] rounded-lg px-2 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-50"
                  >
                    {PLATFORMS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Phone <span className="text-slate-500">(optional)</span>
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+234..."
                  disabled={step === "submitting"}
                  className="w-full bg-white/[0.06] border border-white/[0.08] rounded-lg px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-50"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleJoin}
              disabled={step === "submitting"}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 transition-colors disabled:opacity-50"
            >
              {step === "submitting" ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Users className="w-4 h-4" />
              )}
              Join Community
            </button>
          </div>
        )}

        {/* Footer */}
        <p className="text-center text-xs text-slate-500">
          Powered by{" "}
          <a
            href="https://www.dobbletap.com"
            className="text-blue-400 hover:text-blue-300"
            target="_blank"
            rel="noopener noreferrer"
          >
            Dobble Tap
          </a>
        </p>
      </div>
    </div>
  );
}
