/**
 * DTTracker webhook: POST /dobbletap-webhook-submission
 * Receives submission_created / submission_updated events from Dobble Tap.
 * Creates or updates a row in activation_submissions.
 *
 * activation_submissions schema:
 *   id (UUID PK), activation_id (UUID NOT NULL), creator_id (UUID),
 *   creator_handle (TEXT), creator_platform (TEXT), content_url (TEXT),
 *   proof_url (TEXT), submitted_at (TIMESTAMPTZ), status (pending|approved|rejected),
 *   dobble_tap_submission_id (UUID), synced_to_dobble_tap (BOOLEAN)
 */

import { createClient } from "npm:@supabase/supabase-js@2";
import {
  getLookupId,
  getActivationId,
  ACCEPTED_LOOKUP_KEYS,
} from "../_shared/dttracker-webhook-lookup.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-sync-api-key",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as {
      eventType?: string;
      timestamp?: string;
      data?: Record<string, unknown>;
    };
    const data = body.data ?? {};

    console.log("[submission] Received eventType:", body.eventType);

    const lookupId = getLookupId(data as Record<string, unknown>);
    if (!lookupId) {
      return new Response(
        JSON.stringify({ error: "Missing submission identifier", acceptedKeys: ACCEPTED_LOOKUP_KEYS }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const activationId = getActivationId(data as Record<string, unknown>);
    if (!activationId) {
      return new Response(
        JSON.stringify({ error: "Missing activation_id (creatorCampaignId)" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const supabase = createClient(supabaseUrl, supabaseKey);

    const TABLE = "activation_submissions";
    const COL_DOBBLE_TAP_ID = "dobble_tap_submission_id";

    // Check if submission already exists
    let { data: existing } = await supabase
      .from(TABLE)
      .select("id")
      .eq(COL_DOBBLE_TAP_ID, lookupId)
      .maybeSingle();

    if (!existing) {
      const { data: byId } = await supabase
        .from(TABLE)
        .select("id")
        .eq("id", lookupId)
        .maybeSingle();
      existing = byId;
    }

    const contentUrl =
      (data.postUrl as string) ??
      (data.assetUrl as string) ??
      (data.contentUrl as string) ??
      (data.post_url as string) ??
      null;
    const creatorHandle =
      (data.creatorHandle as string) ??
      (data.creator_handle as string) ??
      null;
    const creatorPlatform = (data.platform as string) ?? null;
    const creatorId = (data.creatorId as string) ?? null;

    if (existing) {
      // Update existing — fill in any missing data
      const updateData: Record<string, unknown> = {
        synced_to_dobble_tap: true,
      };
      if (contentUrl) updateData.content_url = contentUrl;
      if (creatorHandle) updateData.creator_handle = creatorHandle;
      if (creatorPlatform) updateData.creator_platform = creatorPlatform;
      if (creatorId) updateData.creator_id = creatorId;

      await supabase
        .from(TABLE)
        .update(updateData)
        .eq("id", (existing as { id: string }).id);

      console.log(`[submission] Updated existing: ${(existing as { id: string }).id}`);
      return new Response(
        JSON.stringify({ id: (existing as { id: string }).id, status: "updated" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Create new submission with all known columns
    const insertData: Record<string, unknown> = {
      [COL_DOBBLE_TAP_ID]: lookupId,
      activation_id: activationId,
      status: "pending",
      synced_to_dobble_tap: true,
    };
    if (contentUrl) insertData.content_url = contentUrl;
    if (creatorHandle) insertData.creator_handle = creatorHandle;
    if (creatorPlatform) insertData.creator_platform = creatorPlatform;
    if (creatorId) insertData.creator_id = creatorId;

    console.log("[submission] Inserting with keys:", Object.keys(insertData).join(", "));

    const { data: inserted, error: insertError } = await supabase
      .from(TABLE)
      .insert(insertData)
      .select("id")
      .single();

    if (insertError) {
      console.error("[submission] Insert error:", insertError);
      return new Response(
        JSON.stringify({ error: "Insert failed", detail: insertError.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    console.log(`[submission] Created: ${(inserted as { id: string }).id}, handle=${creatorHandle}, activation=${activationId}`);

    return new Response(
      JSON.stringify({ id: (inserted as { id: string }).id, status: "created" }),
      { status: 201, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[submission] Error:", err);
    return new Response(
      JSON.stringify({ error: "Webhook processing failed", detail: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
