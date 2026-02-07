# DTTracker Webhook Quick Reference

**Auth**: `Authorization: Bearer 8f1e2f41a4f31059bfd8f35c7e1c72dceb324829e3a9ba49138a8fcf4fd46f0e`

**Activation ID:** All outbound webhooks send **DTTracker’s activation id** (`campaigns.source_campaign_id`) as `creatorCampaignId`, not Dobbletap’s internal `creator_campaigns.id`. DTTracker should look up activations by this id.

**Creator sync:** Dobbletap sends creator data to DTTracker via `POST /creator-sync-from-dobbletap` (body: `{ eventType, timestamp, creators }`). One payload object per social account; `follower_range` is mapped to numeric. See [DTTRACKER_INTEGRATION_STATUS.md](../../DTTRACKER_INTEGRATION_STATUS.md) for testing.

---

## 1. POST /api/webhooks/submission

```json
{
  "eventType": "submission_created",
  "timestamp": "2026-02-07T15:30:00Z",
  "data": {
    "creatorCampaignId": "uuid",
    "assetId": "uuid",
    "version": 1,
    "assetUrl": "url",
    "note": "string",
    "submittedAt": "iso8601",
    "submittedBy": "uuid"
  }
}
```

---

## 2. POST /api/webhooks/status-change

```json
{
  "eventType": "status_changed",
  "timestamp": "2026-02-07T15:30:00Z",
  "data": {
    "creatorCampaignId": "uuid",
    "oldStatus": "pending",
    "newStatus": "accepted",
    "changedBy": "uuid"
  }
}
```

---

## 3. POST /api/webhooks/review-decision

```json
{
  "eventType": "review_decision",
  "timestamp": "2026-02-07T15:30:00Z",
  "data": {
    "creatorCampaignId": "uuid",
    "assetId": "uuid",
    "decision": "approved",
    "feedback": "string",
    "reviewerType": "agency",
    "reviewedBy": "uuid"
  }
}
```

---

## 4. POST /api/webhooks/post-submitted

```json
{
  "eventType": "post_submitted",
  "timestamp": "2026-02-07T15:30:00Z",
  "data": {
    "creatorCampaignId": "uuid",
    "postUrl": "url",
    "platform": "tiktok",
    "submittedAt": "iso8601",
    "submittedBy": "uuid"
  }
}
```

---

## 5. POST /api/webhooks/campaign-completed

```json
{
  "eventType": "campaign_completed",
  "timestamp": "2026-02-07T15:30:00Z",
  "data": {
    "creatorCampaignId": "uuid",
    "status": "completed",
    "completedAt": "iso8601",
    "paymentAmount": 50000,
    "paymentCurrency": "NGN",
    "paymentReference": "string"
  }
}
```

---

## 6. POST /api/webhooks/verification-completed

```json
{
  "eventType": "verification_completed",
  "timestamp": "2026-02-07T15:30:00Z",
  "data": {
    "entryId": "uuid",
    "campaignId": "uuid",
    "verificationType": "contest_entry",
    "verificationStatus": "verified",
    "verificationResults": { /* varies */ },
    "verifiedAt": "iso8601"
  }
}
```

---

## Expected Response (All Endpoints)

```json
HTTP 200 OK

{
  "id": "your-internal-id",
  "status": "received"
}
```

---

## Error Responses

- **401**: Invalid bearer token
- **400**: Invalid payload
- **422**: Valid payload but business logic error
- **500**: Server error

---

## Idempotency Key

`creatorCampaignId` + `eventType` + `timestamp`

Return 200 OK if already processed (don't create duplicates).

---

## Retry Schedule

1s → 5s → 30s → 2m → 10m (6 attempts total)
