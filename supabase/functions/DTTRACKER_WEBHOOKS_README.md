# DTTracker webhook handlers (reference)

These folders contain **reference implementations** for the webhooks that **DTTracker** must expose to receive events from Dobble Tap. They fix the "Resync 404 Submission not found" issue by:

1. **Accepting more identifier keys** – `submissionId`, `entryId`, `assetId`, `id`, plus snake_case (`submission_id`, etc.) and `creatorCampaignEntryId`.
2. **Activation-scoped fallback** – If lookup by id / dobble_tap_submission_id fails and the payload includes an activation id (`creatorCampaignId`, `activationId`, `campaignId`), look up by `activation_id` + (id or dobble_tap_submission_id).
3. **Logging on 404** – Before returning 404, log `lookupId`, `activationId`, and `receivedKeys` so you can see exactly what Dobble Tap sent.

## Where to use these

- **Dobble Tap** (this repo) **sends** webhooks to DTTracker; it does not run these handlers.
- **DTTracker** (your Supabase project) should **copy or adapt** these handlers into its own `supabase/functions/` and deploy them so that Dobble Tap’s Resync and other calls succeed.

## Files

| File | Purpose |
|------|--------|
| `_shared/dttracker-webhook-lookup.ts` | Shared helpers: `getLookupId(data)`, `getActivationId(data)`, accepted-keys constants. |
| `dobbletap-webhook-verification-completed/index.ts` | Handles `POST /dobbletap-webhook-verification-completed` (verification_completed events). |
| `dobbletap-webhook-review-decision/index.ts` | Handles `POST /dobbletap-webhook-review-decision` (review_decision events). |

## DTTracker setup

1. Copy `_shared/dttracker-webhook-lookup.ts` and the two webhook folders into your **DTTracker** Supabase project under `supabase/functions/`.
2. In each webhook, set `TABLE`, `COL_DOBBLE_TAP_ID`, and `COL_ACTIVATION_ID` to match your schema (e.g. `activation_submissions`, `dobble_tap_submission_id`, `activation_id`).
3. Implement the TODO: update your submission record (verification_status, review_decision, etc.) and update activation progress / completed count.
4. Deploy the functions and point Dobble Tap’s `DTTRACKER_API_URL` at your DTTracker base URL so that:
   - `POST {DTTRACKER_API_URL}/dobbletap-webhook-verification-completed` hits this handler.
   - `POST {DTTRACKER_API_URL}/dobbletap-webhook-review-decision` hits this handler.

## 400 / 404 behavior

- **400** – Returned when no submission identifier is present. Body includes `acceptedKeys` listing the accepted keys.
- **404** – Returned when no row is found after primary lookup, dobble_tap_submission_id lookup, and (if present) activation-scoped fallback. Before returning, the handler logs `lookupId`, `activationId`, and `receivedKeys` to your Edge logs for debugging.
