import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import logo from "figma:asset/136d294c79c3778ac95b0b1978b968aedfe25bbd.png";
import { supabase } from "../utils/supabase/client";

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error" | "invalid">("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Wait for Supabase to process the recovery token from the URL hash
  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setStatus("idle");
      } else if (event === "SIGNED_IN") {
        // If already signed in normally (not via recovery), redirect away
        // We handle this by checking if we got PASSWORD_RECOVERY first
      }
    });

    // Also check if there's already an active session with recovery token
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) {
        setStatus("idle");
      } else {
        // No session yet — wait for onAuthStateChange PASSWORD_RECOVERY event
        // Set a timeout in case the token is invalid/expired
        const timer = setTimeout(() => {
          setStatus((prev) => {
            if (prev === "loading") return "invalid";
            return prev;
          });
        }, 5000);
        return () => clearTimeout(timer);
      }
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!password) newErrors.password = "Password is required";
    else if (password.length < 8) newErrors.password = "Password must be at least 8 characters";
    if (!confirmPassword) newErrors.confirmPassword = "Please confirm your password";
    else if (password !== confirmPassword) newErrors.confirmPassword = "Passwords do not match";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setStatus("loading");
    setErrorMessage("");

    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      setStatus("error");
      setErrorMessage(error.message);
    } else {
      setStatus("success");
      // Sign out the recovery session so /login doesn't auto-redirect to /app
      await supabase.auth.signOut();
      setTimeout(() => navigate("/login"), 2000);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <Link
          to="/"
          className="flex items-center justify-center gap-3 mb-8 hover:opacity-90 transition-opacity"
        >
          <img src={logo} alt="DobbleTap" className="w-10 h-10" />
          <span className="text-2xl font-semibold">DobbleTap</span>
        </Link>

        {/* Card */}
        <div
          className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-8"
          style={{ boxShadow: "0 8px 32px rgba(0, 0, 0, 0.4)" }}
        >
          {status === "loading" && (
            <div className="text-center py-6">
              <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin mx-auto mb-4" />
              <p className="text-white/60 text-sm">Verifying reset link…</p>
            </div>
          )}

          {status === "invalid" && (
            <div className="text-center py-4">
              <h1 className="text-2xl font-semibold mb-2">Link expired</h1>
              <p className="text-white/60 text-sm mb-6">
                This password reset link is invalid or has expired. Please request a new one.
              </p>
              <Link
                to="/login"
                className="inline-block w-full bg-white text-black font-medium py-3 rounded-lg hover:bg-white/90 transition-all text-center"
              >
                Back to login
              </Link>
            </div>
          )}

          {status === "success" && (
            <div className="text-center py-4">
              <div className="w-12 h-12 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center mx-auto mb-4">
                <svg className="w-6 h-6 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h1 className="text-2xl font-semibold mb-2">Password updated</h1>
              <p className="text-white/60 text-sm">
                You can now log in with your new password. Redirecting…
              </p>
            </div>
          )}

          {(status === "idle" || status === "error") && (
            <>
              <div className="mb-8">
                <h1 className="text-2xl font-semibold mb-2">Set new password</h1>
                <p className="text-sm text-white/60">Choose a strong password for your account.</p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
                {/* New password */}
                <div>
                  <label htmlFor="new-password" className="block text-sm font-medium mb-2">
                    New password
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      id="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 pr-12 text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-[#0ea5e9] transition-all"
                      placeholder="Min. 8 characters"
                      disabled={status === "loading"}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-white/60 hover:text-white transition-colors"
                    >
                      {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="text-red-400 text-xs mt-1">{errors.password}</p>
                  )}
                </div>

                {/* Confirm password */}
                <div>
                  <label htmlFor="confirm-password" className="block text-sm font-medium mb-2">
                    Confirm password
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirmPassword ? "text" : "password"}
                      id="confirm-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 pr-12 text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-[#0ea5e9] transition-all"
                      placeholder="Re-enter your password"
                      disabled={status === "loading"}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-white/60 hover:text-white transition-colors"
                    >
                      {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                    </button>
                  </div>
                  {errors.confirmPassword && (
                    <p className="text-red-400 text-xs mt-1">{errors.confirmPassword}</p>
                  )}
                </div>

                {errorMessage && (
                  <div className="rounded-lg border px-4 py-3 text-sm bg-red-500/10 border-red-500/20 text-red-200">
                    {errorMessage}
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full bg-white text-black font-medium py-3 rounded-lg hover:bg-white/90 transition-all focus:outline-none focus:ring-2 focus:ring-[#0ea5e9] focus:ring-offset-2 focus:ring-offset-[#0A0A0A] disabled:opacity-60 disabled:cursor-not-allowed"
                  disabled={!password || !confirmPassword || status === "loading"}
                >
                  Update password
                </button>
              </form>

              <div className="mt-6 text-center">
                <Link to="/login" className="text-sm text-white/60 hover:text-white transition-colors">
                  &larr; Back to login
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
