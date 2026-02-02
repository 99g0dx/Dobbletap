import { UserPlus, Search, Trash2, Upload, FileUp, Download, Share2, Copy, X } from "lucide-react";
import { motion } from "motion/react";
import { useState, useEffect, useRef } from "react";
import { supabase } from "../utils/supabase/client";

export interface BrandFanRow {
  id: string;
  name: string;
  platform: string;
  handle: string;
  followers: number;
  email?: string | null;
  phone?: string | null;
}

interface BrandFansProps {
  userId: string;
  onRefresh?: () => void;
}

const PLATFORMS = ["tiktok", "instagram", "youtube"] as const;

export function BrandFans({ userId, onRefresh }: BrandFansProps) {
  const [fans, setFans] = useState<BrandFanRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [addForm, setAddForm] = useState({ name: "", platform: "instagram" as const, handle: "", followers: 0, email: "", phone: "" });

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const { data } = await supabase
        .from("brand_fans")
        .select("id, name, platform, handle, followers, email, phone")
        .eq("brand_user_id", userId)
        .order("created_at", { ascending: false });
      setFans(
        (data ?? []).map((r: any) => ({
          id: r.id,
          name: r.name ?? "",
          platform: r.platform ?? "instagram",
          handle: r.handle ?? "",
          followers: Number(r.followers ?? 0),
          email: r.email ?? null,
          phone: r.phone ?? null,
        })),
      );
      setLoading(false);
    };
    load();
  }, [userId, onRefresh]);

  const filteredFans = fans.filter(
    (f) =>
      f.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      f.handle.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.from("brand_fans").insert({
      brand_user_id: userId,
      name: addForm.name.trim(),
      platform: addForm.platform,
      handle: addForm.handle.trim(),
      followers: addForm.followers || 0,
      email: addForm.email.trim() || null,
      phone: addForm.phone.trim() || null,
    });
    if (error) {
      console.error(error);
      return;
    }
    setAddForm({ name: "", platform: "instagram", handle: "", followers: 0, email: "", phone: "" });
    setShowAddModal(false);
    onRefresh?.();
    const { data } = await supabase
      .from("brand_fans")
      .select("id, name, platform, handle, followers, email, phone")
      .eq("brand_user_id", userId)
      .order("created_at", { ascending: false });
    setFans(
      (data ?? []).map((r: any) => ({
        id: r.id,
        name: r.name ?? "",
        platform: r.platform ?? "instagram",
        handle: r.handle ?? "",
        followers: Number(r.followers ?? 0),
        email: r.email ?? null,
        phone: r.phone ?? null,
      })),
    );
  };

  const handleDelete = async (id: string) => {
    await supabase.from("brand_fans").delete().eq("id", id).eq("brand_user_id", userId);
    setFans((prev) => prev.filter((f) => f.id !== id));
    onRefresh?.();
  };

  const handleBulkAdd = async (text: string): Promise<{ added: number; errors: string[] }> => {
    const lines = text.trim().split(/\r?\n/).filter(Boolean);
    const hasHeader = lines[0]?.toLowerCase().includes("name") ?? false;
    const start = hasHeader ? 1 : 0;
    let added = 0;
    const errors: string[] = [];
    for (let i = start; i < lines.length; i++) {
      const parts = lines[i].split(",").map((p) => p.trim().replace(/^["']|["']$/g, ""));
      const name = parts[0] ?? "";
      const platform = (parts[1] ?? "instagram").toLowerCase();
      const handle = parts[2] ?? "";
      const followers = parseInt(parts[3] ?? "0", 10) || 0;
      const email = parts[4] ?? null;
      const phone = parts[5] ?? null;
      if (!name && !handle) continue;
      const { error } = await supabase.from("brand_fans").insert({
        brand_user_id: userId,
        name: name || "Fan",
        platform: ["tiktok", "instagram", "youtube"].includes(platform) ? platform : "instagram",
        handle: handle || "",
        followers,
        email: email || null,
        phone: phone || null,
      });
      if (error) errors.push(`Row ${i + 1}: ${error.message}`);
      else added++;
    }
    if (added > 0) {
      const { data } = await supabase
        .from("brand_fans")
        .select("id, name, platform, handle, followers, email, phone")
        .eq("brand_user_id", userId)
        .order("created_at", { ascending: false });
      setFans(
        (data ?? []).map((r: any) => ({
          id: r.id,
          name: r.name ?? "",
          platform: r.platform ?? "instagram",
          handle: r.handle ?? "",
          followers: Number(r.followers ?? 0),
          email: r.email ?? null,
          phone: r.phone ?? null,
        })),
      );
      onRefresh?.();
    }
    return { added, errors };
  };

  const [bulkText, setBulkText] = useState("");
  const [bulkFileName, setBulkFileName] = useState<string | null>(null);
  const [bulkResult, setBulkResult] = useState<{ added: number; errors: string[] } | null>(null);
  const bulkFileInputRef = useRef<HTMLInputElement>(null);

  const [showShareModal, setShowShareModal] = useState(false);
  const [shareFormUrl, setShareFormUrl] = useState<string | null>(null);
  const [shareLoading, setShareLoading] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);

  const handleBulkFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setBulkText(String(reader.result ?? ""));
      setBulkFileName(file.name);
    };
    reader.readAsText(file, "UTF-8");
    e.target.value = "";
  };

  const handleDownloadFansTemplate = () => {
    const content = "name,platform,handle,followers,email,phone\nJane Doe,instagram,@jane,5000,jane@example.com,+1234567890";
    const blob = new Blob([content], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "fans_bulk_template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleShareFormClick = async () => {
    setShareLoading(true);
    setShareError(null);
    setShareFormUrl(null);
    try {
      const baseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
      if (!baseUrl) {
        setShareError("App configuration missing. Set VITE_SUPABASE_URL.");
        setShareLoading(false);
        return;
      }
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        setShareError("Please sign in to get your form link.");
        setShareLoading(false);
        return;
      }
      const fnUrl = `${baseUrl}/functions/v1/make-server-8061e72e/community-form/mine`;
      const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
      const res = await fetch(fnUrl, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
          ...(anonKey ? { apikey: anonKey } : {}),
        },
      });
      const json = (await res.json().catch(() => ({}))) as { slug?: string; formUrl?: string; error?: string };
      if (!res.ok) {
        const msg = json.error ?? `Request failed (${res.status})`;
        setShareError(msg);
        setShareLoading(false);
        return;
      }
      const slug = json.slug?.trim();
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const url = slug
        ? (origin ? `${origin.replace(/\/$/, "")}/f/${slug}` : json.formUrl ?? null)
        : json.formUrl ?? null;
      if (!url) {
        setShareError("Could not build form link.");
        setShareLoading(false);
        return;
      }
      setShareFormUrl(url);
      setShowShareModal(true);
    } catch (err) {
      setShareError(err instanceof Error ? err.message : "Failed to get form link");
    } finally {
      setShareLoading(false);
    }
  };

  const handleCopyFormLink = async () => {
    if (!shareFormUrl) return;
    try {
      await navigator.clipboard.writeText(shareFormUrl);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    } catch {
      setShareError("Could not copy to clipboard");
    }
  };

  const submitBulk = async () => {
    const res = await handleBulkAdd(bulkText);
    setBulkResult(res);
    if (res.added > 0) setBulkText("");
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">Community</h1>
          <p className="text-sm text-slate-400">{fans.length} fans</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleShareFormClick}
            disabled={shareLoading}
            className="px-4 py-2 bg-white/[0.08] text-white border border-white/[0.12] rounded-lg text-sm font-semibold hover:bg-white/[0.12] flex items-center gap-2 disabled:opacity-50"
          >
            <Share2 className="w-4 h-4" />
            {shareLoading ? "Loading…" : "Share form"}
          </button>
          <button
            type="button"
            onClick={() => setShowBulkModal(true)}
            className="px-4 py-2 bg-white/[0.08] text-white border border-white/[0.12] rounded-lg text-sm font-semibold hover:bg-white/[0.12] flex items-center gap-2"
          >
            <Upload className="w-4 h-4" />
            Bulk add
          </button>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2 bg-white text-black rounded-lg text-sm font-semibold hover:bg-white/90 flex items-center gap-2"
          >
            <UserPlus className="w-4 h-4" />
            Add fan
          </button>
        </div>
      </div>
      <div className="mb-6 relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
        <input
          type="text"
          placeholder="Search by name or handle..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-sm text-white placeholder-slate-500 focus:border-[#0ea5e9] focus:outline-none"
        />
      </div>
      {loading ? (
        <div className="py-12 text-center text-slate-400">Loading…</div>
      ) : filteredFans.length === 0 ? (
        <div className="py-20 text-center">
          <div className="w-12 h-12 rounded-xl bg-white/[0.03] flex items-center justify-center mx-auto mb-4">
            <UserPlus className="w-6 h-6 text-slate-600" />
          </div>
          <h3 className="text-base font-medium text-white mb-1">No fans yet</h3>
          <p className="text-sm text-slate-500 mb-4">Add fans or import from CSV to run contests with your community.</p>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2 bg-white text-black rounded-lg text-sm font-semibold hover:bg-white/90"
          >
            Add fan
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredFans.map((fan, index) => (
            <motion.div
              key={fan.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.03 }}
              className="bg-[#0D0D0D]/50 border border-white/[0.06] rounded-xl p-5 flex items-center justify-between"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-amber-500/20 flex items-center justify-center text-amber-400 font-bold text-lg">
                  {fan.name.charAt(0)}
                </div>
                <div>
                  <h3 className="text-base font-semibold text-white">{fan.name}</h3>
                  <p className="text-sm text-slate-400">
                    {fan.platform} · @{fan.handle}
                    {fan.followers > 0 && ` · ${fan.followers.toLocaleString()} followers`}
                  </p>
                  {(fan.email || fan.phone) && (
                  <p className="text-xs text-slate-500 mt-0.5">
                    {[fan.email, fan.phone].filter(Boolean).join(" · ")}
                  </p>
                )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleDelete(fan.id)}
                className="p-2 text-slate-400 hover:text-red-400 rounded-lg"
                aria-label="Remove"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </motion.div>
          ))}
        </div>
      )}

      {showAddModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 px-4" onClick={() => setShowAddModal(false)}>
          <div className="bg-[#0D0D0D] border border-white/[0.12] rounded-2xl max-w-md w-full p-6" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-semibold text-white mb-4">Add fan</h2>
            <form onSubmit={handleAdd} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Name *</label>
                <input
                  value={addForm.name}
                  onChange={(e) => setAddForm((p) => ({ ...p, name: e.target.value }))}
                  className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Platform</label>
                <select
                  value={addForm.platform}
                  onChange={(e) => setAddForm((p) => ({ ...p, platform: e.target.value as typeof addForm.platform }))}
                  className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white"
                >
                  {PLATFORMS.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Handle *</label>
                <input
                  value={addForm.handle}
                  onChange={(e) => setAddForm((p) => ({ ...p, handle: e.target.value }))}
                  placeholder="@handle"
                  className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Followers</label>
                <input
                  type="number"
                  min={0}
                  value={addForm.followers || ""}
                  onChange={(e) => setAddForm((p) => ({ ...p, followers: parseInt(e.target.value, 10) || 0 }))}
                  className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Email (optional)</label>
                <input
                  type="email"
                  value={addForm.email}
                  onChange={(e) => setAddForm((p) => ({ ...p, email: e.target.value }))}
                  className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Phone (optional)</label>
                <input
                  type="tel"
                  value={addForm.phone}
                  onChange={(e) => setAddForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="+1234567890"
                  className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white"
                />
              </div>
              <div className="flex gap-2 justify-end">
                <button type="button" onClick={() => setShowAddModal(false)} className="px-4 py-2 text-slate-400 hover:text-white rounded-lg">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 bg-white text-black rounded-lg text-sm font-semibold hover:bg-white/90">
                  Add
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showBulkModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 px-4" onClick={() => { setShowBulkModal(false); setBulkResult(null); setBulkFileName(null); }}>
          <div className="bg-[#0D0D0D] border border-white/[0.12] rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-semibold text-white mb-2">Bulk add fans</h2>
            <p className="text-sm text-slate-400 mb-3">Upload a CSV with columns: name, platform, handle, followers, email, phone.</p>
            <div className="flex flex-wrap items-center gap-2 mb-4">
              <input
                ref={bulkFileInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleBulkFileChange}
                className="hidden"
                aria-hidden
              />
              <button
                type="button"
                onClick={() => bulkFileInputRef.current?.click()}
                className="px-3 py-2 bg-white/[0.06] border border-white/[0.12] rounded-lg text-sm text-white hover:bg-white/[0.1] flex items-center gap-2"
              >
                <FileUp className="w-4 h-4" />
                Upload CSV file
              </button>
              <button
                type="button"
                onClick={handleDownloadFansTemplate}
                className="px-3 py-2 text-[#0ea5e9] hover:bg-[#0ea5e9]/10 rounded-lg text-sm flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                Download template
              </button>
              {bulkFileName && (
                <span className="text-xs text-slate-500 truncate max-w-[140px]" title={bulkFileName}>{bulkFileName}</span>
              )}
            </div>
            {bulkResult && (
              <div className={`rounded-lg p-3 text-sm mb-4 ${bulkResult.errors.length > 0 ? "bg-amber-500/10 border border-amber-500/20 text-amber-200" : "bg-emerald-500/10 border border-emerald-500/20 text-emerald-200"}`}>
                Added {bulkResult.added}. {bulkResult.errors.length > 0 && bulkResult.errors.slice(0, 3).join("; ")}
              </div>
            )}
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => { setShowBulkModal(false); setBulkResult(null); setBulkFileName(null); }} className="px-4 py-2 text-slate-400 hover:text-white rounded-lg">Cancel</button>
              <button type="button" onClick={submitBulk} className="px-4 py-2 bg-white text-black rounded-lg text-sm font-semibold hover:bg-white/90">Add fans</button>
            </div>
          </div>
        </div>
      )}

      {showShareModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 px-4" onClick={() => { setShowShareModal(false); setShareError(null); }}>
          <div className="bg-[#0D0D0D] border border-white/[0.12] rounded-2xl max-w-md w-full p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-white">Share form with your community</h2>
              <button type="button" onClick={() => { setShowShareModal(false); setShareError(null); }} className="p-2 text-slate-400 hover:text-white rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>
            {shareError && (
              <p className="text-sm text-red-400 mb-3">{shareError}</p>
            )}
            {shareFormUrl && (
              <>
                <p className="text-sm text-slate-400 mb-3">Share this link so people can join your community. They fill the form and are added as fans.</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    value={shareFormUrl}
                    className="flex-1 px-3 py-2 bg-white/[0.03] border border-white/[0.06] rounded-lg text-white text-sm font-mono"
                  />
                  <button
                    type="button"
                    onClick={handleCopyFormLink}
                    className="px-4 py-2 bg-white text-black rounded-lg text-sm font-semibold hover:bg-white/90 flex items-center gap-2"
                  >
                    <Copy className="w-4 h-4" />
                    {shareCopied ? "Copied" : "Copy link"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
