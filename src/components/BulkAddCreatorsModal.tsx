import { X, Upload, FileUp, Download } from "lucide-react";
import { useState, useRef } from "react";
import type { Currency } from "../utils/currency";

export interface BulkCreatorRow {
  name: string;
  niche: string;
  baseRate: number;
  platform: string;
  handle: string;
  followers: number;
}

interface BulkAddCreatorsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBulkAdd: (rows: BulkCreatorRow[]) => Promise<{ added: number; errors: string[] }>;
  defaultCurrency?: Currency;
  onSuccess?: () => void;
}

const DEFAULT_CSV_HEADER = "name,niche,base_rate,platform,handle,followers";

function parseCsv(text: string): BulkCreatorRow[] {
  const lines = text.trim().split(/\r?\n/).filter(Boolean);
  if (lines.length === 0) return [];
  const header = lines[0].toLowerCase().replace(/\s/g, "_");
  const hasHeader = header.includes("name") && (header.includes("platform") || header.includes("handle"));
  const start = hasHeader ? 1 : 0;
  const rows: BulkCreatorRow[] = [];
  for (let i = start; i < lines.length; i++) {
    const line = lines[i];
    const parts = line.split(",").map((p) => p.trim().replace(/^["']|["']$/g, ""));
    const name = parts[0] ?? "";
    const niche = parts[1] ?? "";
    const baseRate = parseFloat(parts[2] ?? "0") || 0;
    const platform = (parts[3] ?? "tiktok").toLowerCase();
    const handle = parts[4] ?? "";
    const followers = parseInt(parts[5] ?? "0", 10) || 0;
    if (name || handle) {
      rows.push({
        name: name || "Creator",
        niche,
        baseRate,
        platform: ["tiktok", "instagram", "youtube"].includes(platform) ? platform : "tiktok",
        handle: handle || name.toLowerCase().replace(/\s+/g, ""),
        followers,
      });
    }
  }
  return rows;
}

export function BulkAddCreatorsModal({
  isOpen,
  onClose,
  onBulkAdd,
  defaultCurrency = "NGN",
  onSuccess,
}: BulkAddCreatorsModalProps) {
  const [csvText, setCsvText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ added: number; errors: string[] } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCsvText(String(reader.result ?? ""));
      setFileName(file.name);
    };
    reader.readAsText(file, "UTF-8");
    e.target.value = "";
  };

  const handleDownloadTemplate = () => {
    const content = DEFAULT_CSV_HEADER + "\nCreator A,Beauty,50000,instagram,@creadora,10000";
    const blob = new Blob([content], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "creators_bulk_template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const rows = parseCsv(csvText);
    if (rows.length === 0) {
      setResult({ added: 0, errors: ["No valid rows. Use columns: name, niche, base_rate, platform, handle, followers"] });
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const res = await onBulkAdd(rows);
      setResult(res);
      if (res.added > 0) {
        setCsvText("");
        onSuccess?.();
      }
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setCsvText("");
    setFileName(null);
    setResult(null);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 px-4" onClick={handleClose}>
      <div
        className="bg-[#0D0D0D] border border-white/[0.12] rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-4 border-b border-white/[0.06]">
          <h2 className="text-lg font-semibold text-white">Bulk add creators</h2>
          <button type="button" onClick={handleClose} className="p-2 text-slate-400 hover:text-white rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          <p className="text-sm text-slate-400">
            Upload a CSV file.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="hidden"
              aria-hidden
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-2 bg-white/[0.06] border border-white/[0.12] rounded-lg text-sm text-white hover:bg-white/[0.1] flex items-center gap-2"
            >
              <FileUp className="w-4 h-4" />
              Upload CSV file
            </button>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="px-3 py-2 text-[#0ea5e9] hover:bg-[#0ea5e9]/10 rounded-lg text-sm flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              Download template
            </button>
            {fileName && (
              <span className="text-xs text-slate-500 truncate max-w-[140px]" title={fileName}>
                {fileName}
              </span>
            )}
          </div>
          {result && (
            <div className={`rounded-lg p-3 text-sm ${result.errors.length > 0 ? "bg-amber-500/10 border border-amber-500/20 text-amber-200" : "bg-emerald-500/10 border border-emerald-500/20 text-emerald-200"}`}>
              {result.added > 0 && <p>Added {result.added} creator(s).</p>}
              {result.errors.length > 0 && (
                <ul className="mt-1 list-disc list-inside">
                  {result.errors.slice(0, 5).map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                  {result.errors.length > 5 && <li>… and {result.errors.length - 5} more</li>}
                </ul>
              )}
            </div>
          )}
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={handleClose} className="px-4 py-2 text-slate-400 hover:text-white rounded-lg">
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !csvText.trim()}
              className="px-4 py-2 bg-white text-black rounded-lg text-sm font-semibold hover:bg-white/90 disabled:opacity-50 flex items-center gap-2"
            >
              <Upload className="w-4 h-4" />
              {loading ? "Adding…" : "Add creators"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
