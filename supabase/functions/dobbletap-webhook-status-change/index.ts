/**
 * DTTracker webhook: POST /dobbletap-webhook-status-change
 * Receives status_changed events from Dobble Tap when an entry is approved/rejected.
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
      data?: Record<string, unknown>;
    };
    const data = body.data ?? {};

    console.log("[status-change] Received:", JSON.stringify(body));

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

    const TABLE = "activation_submissions";
    const COL_DOBBLE_TAP_ID = "dobble_tap_submission_id";
    const COL_ACTIVATION_ID = "activation_id";

    // 1) Look up by primary id
    let { data: row, error } = await supabase
      .from(TABLE)
      .select("id, status")
      .eq("id", lookupId)
      .maybeSingle();

    // 2) If not found, look up by dobble_tap_submission_id
    if (!error && !row) {
      const r = await supabase
        .from(TABLE)
        .select("id, status")
        .eq(COL_DOBBLE_TAP_ID, lookupId)
        .maybeSingle();
      row = r.data;
      error = r.error;
    }

    // 3) Activation-scoped fallback
    const activationId = getActivationId(data as Record<string, unknown>);
    if (!error && !row && activationId) {
      const byActivation = await supabase
        .from(TABLE)
        .select("id, status")
        .eq(COL_ACTIVATION_ID, activationId)
        .or(`id.eq.${lookupId},${COL_DOBBLE_TAP_ID}.eq.${lookupId}`)
        .maybeSingle();
      row = byActivation.data;
      error = byActivation.error;
    }

    if (error) {
      console.error("[status-change] Lookup error:", error);
      return new Response(
        JSON.stringify({ error: "Lookup failed", detail: error.message }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    if (!row) {
      console.warn("[status-change] Submission not found", {
        lookupId,
        activationId,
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

    // Update the submission status
    // Map Dobble Tap statuses to DTTracker statuses (pending|approved|rejected)
    const rawStatus = data.newStatus as string | undefined;
    const statusMap: Record<string, string> = {
      selected: "approved",
      approved: "approved",
      rejected: "rejected",
      pending_review: "pending",
      pending: "pending",
    };
    const newStatus = rawStatus ? (statusMap[rawStatus] ?? rawStatus) : undefined;
    if (newStatus) {
      const { error: updateError } = await supabase
        .from(TABLE)
        .update({ status: newStatus })
        .eq("id", (row as { id: string }).id);

      if (updateError) {
        console.error("[status-change] Update error:", updateError);
        return new Response(
          JSON.stringify({
            error: "Update failed",
            detail: updateError.message,
          }),
          {
            status: 500,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }
    }

    console.log(
      `[status-change] Updated submission ${(row as { id: string }).id}: ${(row as { status?: string }).status} → ${newStatus ?? "unchanged"}`,
    );

    return new Response(
      JSON.stringify({ id: (row as { id: string }).id, status: "updated" }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[status-change] Error:", err);
    return new Response(
      JSON.stringify({ error: "Webhook processing failed", detail: message }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
