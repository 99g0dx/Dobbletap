/**
 * Shared lookup helpers for DTTracker webhooks that receive events from Dobble Tap.
 * Use these to resolve submission/entry from payload so Resync and other callers work
 * even when Dobble Tap sends different identifier keys (camelCase, snake_case, etc.).
 *
 * Copy this file into the DTTracker repo under _shared/ or inline into each webhook.
 */

export const ACCEPTED_LOOKUP_KEYS =
  "submissionId, entryId, assetId, id, submission_id, entry_id, asset_id, creatorCampaignEntryId";

export const ACCEPTED_ACTIVATION_KEYS =
  "activationId, creatorCampaignId, campaignId, activation_id, campaign_id";

/**
 * Build submission/entry lookup id from payload data.
 * Accepts camelCase and snake_case, plus data.id and creatorCampaignEntryId.
 */
export function getLookupId(data: Record<string, unknown>): string | null {
  const id =
    data.submissionId ??
    data.entryId ??
    data.assetId ??
    data.id ??
    data.submission_id ??
    data.entry_id ??
    data.asset_id ??
    data.creatorCampaignEntryId;
  return typeof id === "string" && id.trim() ? id.trim() : null;
}

/**
 * Build activation/campaign id from payload for scoped fallback lookup.
 */
export function getActivationId(data: Record<string, unknown>): string | null {
  const id =
    data.activationId ??
    data.creatorCampaignId ??
    data.campaignId ??
    data.activation_id ??
    data.campaign_id;
  return typeof id === "string" && id.trim() ? id.trim() : null;
}
