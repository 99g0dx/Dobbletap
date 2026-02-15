/**
 * DTTracker webhook: POST /dobbletap-webhook-verification-completed
 * Receives verification_completed events from Dobble Tap.
 *
 * Copy this into the DTTracker Supabase project. Configure table/column names
 * to match your schema (e.g. activation_submissions, dobble_tap_submission_id, activation_id).
 */

import { createClient } from "npm:@supabase/supabase-js@2";
import {
  getLookupId,
  getActivationId,
  ACCEPTED_LOOKUP_KEYS,
} from "../_shared/dttracker-webhook-lookup.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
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
    const body = await req.json().catch(() => ({})) as {
      eventType?: string;
      data?: Record<string, unknown>;
    };
    const data = body.data ?? {};

    const lookupId = getLookupId(data as Record<string, unknown>);
    if (!lookupId) {
      return new Response(
        JSON.stringify({
          error: "Missing submission identifier",
          acceptedKeys: ACCEPTED_LOOKUP_KEYS,
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Table/column names: adjust to your DTTracker schema
    const TABLE = "activation_submissions";
    const COL_DOBBLE_TAP_ID = "dobble_tap_submission_id";
    const COL_ACTIVATION_ID = "activation_id";

    // 1) Look up by primary id
    let { data: row, error } = await supabase
      .from(TABLE)
      .select("id")
      .eq("id", lookupId)
      .maybeSingle();

    // 2) If not found, look up by dobble_tap_submission_id
    if (!error && !row) {
      const r = await supabase
        .from(TABLE)
        .select("id")
        .eq(COL_DOBBLE_TAP_ID, lookupId)
        .maybeSingle();
      row = r.data;
      error = r.error;
    }

    // 3) Activation-scoped fallback: activation_id + (id or dobble_tap_submission_id)
    const activationId = getActivationId(data as Record<string, unknown>);
    if (!error && !row && activationId) {
      const byActivation = await supabase
        .from(TABLE)
        .select("id")
        .eq(COL_ACTIVATION_ID, activationId)
        .or(`id.eq.${lookupId},${COL_DOBBLE_TAP_ID}.eq.${lookupId}`)
        .maybeSingle();
      row = byActivation.data;
      error = byActivation.error;
    }

    if (error) {
      console.error("[verification-completed] Lookup error:", error);
      return new Response(
        JSON.stringify({ error: "Lookup failed", detail: error.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    if (!row) {
      console.warn("Submission not found", {
        lookupId,
        activationId: getActivationId(data as Record<string, unknown>) ?? undefined,
        receivedKeys: Object.keys(data),
      });
      return new Response(
        JSON.stringify({
          error: "Submission not found",
          status: "submission_not_found",
          event_id: crypto.randomUUID(),
        }),
        {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // TODO: Update your submission record (e.g. verification_status, verified_at)
    // and update activation progress / completed count for the progress bar.

    return new Response(
      JSON.stringify({ id: (row as { id: string }).id, status: "recorded" }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[verification-completed] Error:", err);
    return new Response(
      JSON.stringify({ error: "Webhook processing failed", detail: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
