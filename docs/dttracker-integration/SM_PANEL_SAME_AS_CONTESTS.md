# SM Panel: Connect the Same Way as Contests

**For DTTracker team.** SM panel activations sync to Dobble Tap using the **same** webhook and payload shape as contests. Only the campaign type field changes.

---

## Same webhook URL

```
POST https://<project-ref>.supabase.co/functions/v1/make-server-8061e72e/webhooks/dttracker
```

Use the same URL you use for contest activations.

---

## Same event types

Send one of:

- `campaign_created`
- `activation_created`
- `activation_updated`

Dobble Tap creates or updates the campaign in both cases (contest and SM panel).

---

## Payload: same shape, set `campaign_type` to `"sm_panel"`

Include the activation/campaign id in `data` using one of: `dttrackerCampaignId`, `activation_id`, `activationId`, `campaign_id`, `campaignId`, or `id`.

Set the type so Dobble Tap stores it as an SM panel:

- **Contest:** `data.campaign_type` (or `campaignType` or `type`) = `"contest"`
- **SM panel:** `data.campaign_type` (or `campaignType` or `type`) = `"sm_panel"`

Optional for SM panel: `data.task_type` (e.g. `"like"`, `"comment"`, `"instagram_story"`) maps to `sm_panel_activity_type`.

**Minimal SM panel example:**

```json
{
  "eventType": "activation_created",
  "data": {
    "activation_id": "1c85f637-e4e1-4c87-aaab-522b7ed03341",
    "campaign_type": "sm_panel",
    "task_type": "like",
    "brand": "Brand Name",
    "title": "SM Panel Activation",
    "platform": "instagram",
    "deliverable": "Like the post and upload proof",
    "compensation": 5000
  }
}
```

---

## Offers: same as contests

For creators to see the activation in Dobble Tap, send **`offer_sent`** for each participant (same as for contests), with the same activation id and creator identifier (`creator_id` or `creatorEmail`).

---

## Summary

| Step | Contests | SM panel |
|------|----------|----------|
| Webhook URL | Same | Same |
| Events | `campaign_created` / `activation_created` / `activation_updated` | Same |
| Payload id | `activation_id` or equivalent | Same |
| Type field | `campaign_type: "contest"` | `campaign_type: "sm_panel"` |
| Offers | `offer_sent` per creator | Same |

If SM panel activations are not appearing in Dobble Tap, ensure your outbound webhook is triggered for SM panel the same way as for contests and that the payload includes `campaign_type: "sm_panel"`.
