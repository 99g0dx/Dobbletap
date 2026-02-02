import { useState } from "react";
import { useParams } from "react-router-dom";
import { Users } from "lucide-react";
import logo from "figma:asset/fcad7446971be733d3427a6b22f8f64253529daf.png";

const PLATFORMS = ["tiktok", "instagram", "youtube"] as const;

export function CommunityFormPage() {
  const { formSlug } = useParams<{ formSlug: string }>();
  const [name, setName] = useState("");
  const [platform, setPlatform] = useState<typeof PLATFORMS[number]>("instagram");
  const [handle, setHandle] = useState("");
  const [followers, setFollowers] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formSlug?.trim()) {
      setError("Invalid form link.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const baseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
      if (!baseUrl) {
        setError("Configuration error.");
        setSubmitting(false);
        return;
      }
      const res = await fetch(`${baseUrl}/functions/v1/make-server-8061e72e/community-form/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          formSlug: formSlug.trim(),
          name: name.trim(),
          platform,
          handle: handle.trim(),
          followers: followers.trim() ? parseInt(followers, 10) || 0 : 0,
          email: email.trim() || undefined,
          phone: phone.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({})) as { success?: boolean; error?: string };
      if (!res.ok) {
        setError(data.error ?? "Something went wrong. Please try again.");
        setSubmitting(false);
        return;
      }
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!formSlug) {
    return (
      <div className="min-h-screen bg-[#0A0A0A] flex flex-col items-center justify-center px-4">
        <p className="text-slate-400">Invalid form link.</p>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-[#0A0A0A] flex flex-col items-center justify-center px-4 sm:px-6">
        <div className="w-full max-w-md">
          <div className="flex items-center justify-center gap-2 mb-8">
            <img src={logo} alt="Dobble Tap" className="h-10 w-10" />
            <span className="text-xl font-bold text-white">Dobble Tap</span>
          </div>
          <div className="bg-[#0D0D0D]/50 border border-white/[0.06] rounded-2xl p-8 text-center">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-emerald-500/10 text-emerald-400 mb-6">
              <Users className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-bold text-white mb-2">You&apos;re in!</h1>
            <p className="text-slate-400 text-sm">
              Thanks for joining the community.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0A0A0A] flex flex-col items-center justify-center px-4 sm:px-6 py-12">
      <div className="w-full max-w-md">
        <div className="flex items-center justify-center gap-2 mb-8">
          <img src={logo} alt="Dobble Tap" className="h-10 w-10" />
          <span className="text-xl font-bold text-white">Dobble Tap</span>
        </div>
        <div className="bg-[#0D0D0D]/50 border border-white/[0.06] rounded-2xl p-8">
          <h1 className="text-xl font-bold text-white mb-2">Join the community</h1>
          <p className="text-slate-400 text-sm mb-6">
            Fill in your details to be added to the community.
          </p>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Name *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white placeholder-slate-500 focus:border-[#0ea5e9] focus:outline-none"
                placeholder="Your name"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Platform *</label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value as typeof PLATFORMS[number])}
                className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white focus:border-[#0ea5e9] focus:outline-none"
              >
                {PLATFORMS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Handle *</label>
              <input
                type="text"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                required
                className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white placeholder-slate-500 focus:border-[#0ea5e9] focus:outline-none"
                placeholder="@yourhandle"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Followers (optional)</label>
              <input
                type="number"
                min={0}
                value={followers}
                onChange={(e) => setFollowers(e.target.value)}
                className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white placeholder-slate-500 focus:border-[#0ea5e9] focus:outline-none"
                placeholder="0"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Email (optional)</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white placeholder-slate-500 focus:border-[#0ea5e9] focus:outline-none"
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Phone (optional)</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white placeholder-slate-500 focus:border-[#0ea5e9] focus:outline-none"
                placeholder="+1234567890"
              />
            </div>
            {error && (
              <p className="text-sm text-red-400">{error}</p>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 bg-white text-black font-semibold rounded-xl hover:bg-white/90 disabled:opacity-50 transition-colors"
            >
              {submitting ? "Submitting…" : "Join"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
