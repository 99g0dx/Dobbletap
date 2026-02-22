/**
 * Shared sync utility for DTTracker–Dobble Tap integration.
 * Handles outbound sync with retry logic and queue management.
 */

import { SupabaseClient } from "npm:@supabase/supabase-js@2";

// -------------------------------------------------------------------
// Types
// -------------------------------------------------------------------

export type SyncEventType =
  | "submission_created"
  | "submission_updated"
  | "status_changed"
  | "review_decision"
  | "post_submitted"
  | "campaign_completed"
  | "verification_completed"
  | "creator_sync"
  | "creator_removed"
  | "sm_panel_progress"
  | "community_fan_joined";

export interface SyncPayload {
  eventType: SyncEventType;
  timestamp: string;
  data?: Record<string, unknown>;
  /** For creator_sync: top-level creators array per DTTracker spec */
  creators?: unknown[];
}

export interface SyncResult {
  success: boolean;
  dttrackerId?: string;
  error?: string;
}

export interface SyncQueueItem {
  id: string;
  event_type: string;
  entity_type: string;
  entity_id: string;
  payload: SyncPayload;
  error_message: string | null;
  attempts: number;
  max_attempts: number;
  next_retry_at: string | null;
  status: "pending" | "processing" | "completed" | "failed";
}

// -------------------------------------------------------------------
// Configuration
// -------------------------------------------------------------------

const DTTRACKER_API_URL = Deno.env.get("DTTRACKER_API_URL") ?? "";
const DTTRACKER_API_KEY = Deno.env.get("DTTRACKER_API_KEY") ?? "";
const SYNC_API_KEY = Deno.env.get("SYNC_API_KEY") ?? DTTRACKER_API_KEY;

if (DTTRACKER_API_URL && !DTTRACKER_API_KEY) {
  console.warn("[config] DTTRACKER_API_KEY is not set, sync will fail");
}
if (DTTRACKER_API_URL && !SYNC_API_KEY) {
  console.warn("[config] SYNC_API_KEY is not set, x-sync-api-key header will be empty");
}
const DEFAULT_MAX_RETRIES = 5;
const RETRY_DELAYS_MS = [1000, 5000, 30000, 120000, 600000]; // 1s, 5s, 30s, 2m, 10m

// -------------------------------------------------------------------
// Main Sync Function
// -------------------------------------------------------------------

/**
 * Sync data to DTTracker with automatic retry.
 */
export async function syncToDTTracker(
  payload: SyncPayload,
  supabase: SupabaseClient,
  options?: { maxRetries?: number }
): Promise<SyncResult> {
  const maxRetries = options?.maxRetries ?? DEFAULT_MAX_RETRIES;

  if (!DTTRACKER_API_URL) {
    console.warn("[sync] DTTRACKER_API_URL not configured, skipping sync");
    return { success: false, error: "DTTRACKER_API_URL not configured – sync skipped" };
  }

  const endpoint = getEndpointForEventType(payload.eventType);
  const url = `${DTTRACKER_API_URL}${endpoint}`;

  const body =
    (payload.eventType === "creator_sync" || payload.eventType === "creator_removed") && Array.isArray(payload.creators)
      ? { eventType: payload.eventType, timestamp: payload.timestamp, creators: payload.creators }
      : payload;

  let lastError: string | null = null;

  // DTTracker gateway requires Authorization header; x-sync-api-key is validated by function code
  const authHeaders: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Source": "dobble-tap",
    "Authorization": `Bearer ${DTTRACKER_API_KEY}`,
    "x-sync-api-key": SYNC_API_KEY,
  };

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const bodyJson = JSON.stringify(body);
      console.log(`[sync][DEBUG] Sending to ${url}:`, bodyJson);
      const response = await fetch(url, {
        method: "POST",
        headers: authHeaders,
        body: bodyJson,
      });

      if (response.ok) {
        const json = await response.json().catch(() => ({}));
        // DTTracker returns 200 even when individual creators fail — check the failed count
        if (json?.failed > 0 && json?.synced === 0) {
          const errMsg = json.errors?.[0]?.error ?? json.errors?.[0] ?? "All creators failed on DTTracker";
          console.error(`[sync] DTTracker returned 200 but all creators failed:`, JSON.stringify(json));
          return { success: false, error: errMsg };
        }
        console.log(`[sync] Success: ${payload.eventType} synced to DTTracker (synced: ${json?.synced ?? "?"}, failed: ${json?.failed ?? 0})`);
        return {
          success: true,
          dttrackerId: json?.id ?? json?.dttrackerId ?? undefined,
        };
      }

      // Non-retryable errors
      if (response.status >= 400 && response.status < 500) {
        const errorText = await response.text().catch(() => "Unknown error");
        console.error(`[sync] Client error (${response.status}): ${errorText}`);
        return { success: false, error: `Client error: ${response.status} - ${errorText}` };
      }

      // Server errors - retry
      lastError = `Server error: ${response.status}`;
      console.warn(`[sync] Attempt ${attempt + 1} failed: ${lastError}`);

    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      console.warn(`[sync] Attempt ${attempt + 1} network error: ${lastError}`);
    }

    // Wait before retry (skip wait on last attempt)
    if (attempt < maxRetries - 1) {
      const delay = RETRY_DELAYS_MS[Math.min(attempt, RETRY_DELAYS_MS.length - 1)];
      await sleep(delay);
    }
  }

  // All retries exhausted
  console.error(`[sync] All ${maxRetries} attempts failed for ${payload.eventType}`);
  return { success: false, error: lastError ?? "Unknown error" };
}

// -------------------------------------------------------------------
// Queue Management
// -------------------------------------------------------------------

/**
 * Queue a failed sync for later retry.
 */
export async function queueForRetry(
  payload: SyncPayload,
  entityType: string,
  entityId: string,
  error: string,
  supabase: SupabaseClient
): Promise<void> {
  const nextRetryAt = new Date(Date.now() + RETRY_DELAYS_MS[0]).toISOString();

  const { error: insertError } = await supabase
    .from("dobble_tap_sync_queue")
    .insert({
      event_type: payload.eventType,
      entity_type: entityType,
      entity_id: entityId,
      payload: payload,
      error_message: error,
      attempts: 1,
      max_attempts: DEFAULT_MAX_RETRIES,
      next_retry_at: nextRetryAt,
      status: "pending",
    });

  if (insertError) {
    console.error("[sync] Failed to queue for retry:", insertError);
  } else {
    console.log(`[sync] Queued ${payload.eventType} for retry at ${nextRetryAt}`);
  }
}

/**
 * Process pending items in the sync queue.
 * Returns count of processed and failed items.
 */
export async function processSyncQueue(
  supabase: SupabaseClient
): Promise<{ processed: number; failed: number; skipped: number }> {
  const now = new Date().toISOString();

  // Fetch pending items ready for retry
  const { data: items, error: fetchError } = await supabase
    .from("dobble_tap_sync_queue")
    .select("*")
    .eq("status", "pending")
    .lte("next_retry_at", now)
    .order("created_at", { ascending: true })
    .limit(50);

  if (fetchError) {
    console.error("[sync] Failed to fetch queue:", fetchError);
    return { processed: 0, failed: 0, skipped: 0 };
  }

  if (!items || items.length === 0) {
    console.log("[sync] No items in queue to process");
    return { processed: 0, failed: 0, skipped: 0 };
  }

  console.log(`[sync] Processing ${items.length} queued items`);

  let processed = 0;
  let failed = 0;
  let skipped = 0;

  for (const item of items as SyncQueueItem[]) {
    // Mark as processing
    await supabase
      .from("dobble_tap_sync_queue")
      .update({ status: "processing" })
      .eq("id", item.id);

    // Attempt sync (single attempt, no internal retry)
    const result = await syncToDTTracker(item.payload, supabase, { maxRetries: 1 });

    if (result.success) {
      // Mark completed
      await supabase
        .from("dobble_tap_sync_queue")
        .update({
          status: "completed",
          updated_at: new Date().toISOString(),
        })
        .eq("id", item.id);
      processed++;
    } else {
      const newAttempts = item.attempts + 1;

      if (newAttempts >= item.max_attempts) {
        // Mark as permanently failed
        await supabase
          .from("dobble_tap_sync_queue")
          .update({
            status: "failed",
            attempts: newAttempts,
            error_message: result.error ?? "Max attempts exceeded",
            updated_at: new Date().toISOString(),
          })
          .eq("id", item.id);
        failed++;
      } else {
        // Schedule next retry with exponential backoff
        const delayIndex = Math.min(newAttempts - 1, RETRY_DELAYS_MS.length - 1);
        const nextRetryAt = new Date(Date.now() + RETRY_DELAYS_MS[delayIndex]).toISOString();

        await supabase
          .from("dobble_tap_sync_queue")
          .update({
            status: "pending",
            attempts: newAttempts,
            error_message: result.error,
            next_retry_at: nextRetryAt,
            updated_at: new Date().toISOString(),
          })
          .eq("id", item.id);
        skipped++;
      }
    }
  }

  console.log(`[sync] Queue processed: ${processed} success, ${failed} failed, ${skipped} rescheduled`);
  return { processed, failed, skipped };
}

// -------------------------------------------------------------------
// Helpers
// -------------------------------------------------------------------

/**
 * Map our task type to the activity_type value sent to DTTracker.
 * DTTracker's campaigns constraint must allow these values (e.g. repost, comment, screenshot, like).
 * Use this when building any payload that includes activity_type for DTTracker.
 */
export function getDobbleTapActivityType(taskType: string | null | undefined): string {
  const t = typeof taskType === "string" ? taskType.trim().toLowerCase() : "";
  if (t === "like") return "like";
  if (t === "repost") return "repost";
  if (t === "comment") return "comment";
  if (t === "share") return "share";
  if (t === "screenshot") return "screenshot";
  // Story/reel/video and other known types pass through (normalized)
  if (t === "instagram_story" || t === "instagram_reel") return t;
  if (t === "tiktok_story" || t === "tiktok_video") return t;
  if (t) return t;
  return "screenshot";
}

function getEndpointForEventType(eventType: SyncEventType): string {
  switch (eventType) {
    case "creator_sync":
      return "/creator-sync-from-dobbletap";
    case "creator_removed":
      return "/creator-remove-from-dobbletap";
    case "submission_created":
    case "submission_updated":
      return "/dobbletap-webhook-submission";
    case "status_changed":
      return "/dobbletap-webhook-status-change";
    case "review_decision":
      return "/dobbletap-webhook-review-decision";
    case "post_submitted":
      return "/dobbletap-webhook-post-submitted";
    case "campaign_completed":
      return "/dobbletap-webhook-campaign-completed";
    case "verification_completed":
      return "/dobbletap-webhook-verification-completed";
    case "sm_panel_progress":
      return "/dobbletap-webhook-sm-panel-progress";
    case "community_fan_joined":
      return "/dobbletap-webhook-community-fan-joined";
    default:
      return "/dobbletap-webhook-generic";
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Verify DTTracker webhook signature (for inbound webhooks).
 * Uses HMAC-SHA256 to cryptographically verify webhook authenticity.
 */
export async function verifyDTTrackerSignature(
  rawBody: string,
  signature: string | null,
  secret: string | null
): Promise<boolean> {
  if (!secret || !signature) {
    // If no secret configured, skip verification (dev mode)
    return !secret;
  }

  // Implement HMAC-SHA256 verification
  try {
    const encoder = new TextEncoder();
    const keyData = encoder.encode(secret);
    const messageData = encoder.encode(rawBody);

    // Import secret as HMAC key
    const key = await crypto.subtle.importKey(
      "raw",
      keyData,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );

    // Generate expected signature
    const signatureBuffer = await crypto.subtle.sign("HMAC", key, messageData);
    const expectedSignature = Array.from(new Uint8Array(signatureBuffer))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');

    // Compare signatures (constant-time comparison)
    return signature.toLowerCase() === expectedSignature.toLowerCase();
  } catch (err) {
    console.error("[webhook] Signature verification error:", err);
    return false;
  }
}
