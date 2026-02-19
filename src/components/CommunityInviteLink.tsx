/**
 * Community Invite Link Management Card.
 * Allows brand owners to generate, copy, revoke, and regenerate invite links.
 * Embed this in any community/fan management section.
 */

import { useState } from "react";
import { Copy, Check, Link2, RefreshCw, Trash2, Users, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useCommunityInviteLink } from "@/hooks/useCommunityInvite";

interface CommunityInviteLinkProps {
  brandUserId: string;
}

export function CommunityInviteLink({ brandUserId }: CommunityInviteLinkProps) {
  const { link, loading, error, generate, revoke } =
    useCommunityInviteLink(brandUserId);
  const [generating, setGenerating] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [copied, setCopied] = useState(false);

  const inviteUrl = link?.token
    ? `${window.location.origin}/community/join/${link.token}`
    : null;

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      await generate();
      toast.success("Invite link generated");
    } catch {
      toast.error("Failed to generate invite link");
    } finally {
      setGenerating(false);
    }
  };

  const handleRevoke = async () => {
    setRevoking(true);
    try {
      await revoke();
      toast.success("Invite link revoked");
    } catch {
      toast.error("Failed to revoke invite link");
    } finally {
      setRevoking(false);
    }
  };

  const handleCopy = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      toast.success("Link copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Failed to copy link");
    }
  };

  if (loading) {
    return (
      <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] p-4">
        <div className="flex items-center gap-2 text-slate-400 text-sm">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading invite link…
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] p-4 space-y-3">
      <div className="flex items-center gap-2">
        <Link2 className="w-4 h-4 text-blue-400" />
        <h3 className="text-sm font-semibold text-white">
          Community Invite Link
        </h3>
      </div>

      {error && (
        <p className="text-xs text-red-400">{error}</p>
      )}

      {!link ? (
        <div className="space-y-2">
          <p className="text-xs text-slate-400">
            Generate a shareable link so fans can join your community. New fans
            without a Dobble Tap account will be prompted to create one.
          </p>
          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-500 transition-colors disabled:opacity-50"
          >
            {generating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Link2 className="w-4 h-4" />
            )}
            Generate Invite Link
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {/* URL display + copy */}
          <div className="flex items-center gap-2">
            <div className="flex-1 min-w-0">
              <input
                readOnly
                value={inviteUrl ?? ""}
                className="w-full bg-white/[0.06] border border-white/[0.08] rounded-lg px-3 py-2 text-sm text-slate-300 truncate focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="shrink-0 p-2 rounded-lg bg-white/[0.06] border border-white/[0.08] text-slate-300 hover:text-white hover:bg-white/[0.1] transition-colors"
              title="Copy link"
            >
              {copied ? (
                <Check className="w-4 h-4 text-green-400" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Stats + actions */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <Users className="w-3.5 h-3.5" />
              <span>{link.join_count} joined</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleGenerate}
                disabled={generating}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-300 bg-white/[0.06] hover:bg-white/[0.1] transition-colors disabled:opacity-50"
                title="Generate new link (revokes old)"
              >
                {generating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                Regenerate
              </button>
              <button
                type="button"
                onClick={handleRevoke}
                disabled={revoking}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-red-400 bg-red-600/10 hover:bg-red-600/20 transition-colors disabled:opacity-50"
                title="Revoke link"
              >
                {revoking ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                Revoke
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
