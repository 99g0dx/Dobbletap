# DTTracker → Dobbletap Integration - Quick Reference

**Status**: ✅ Production Ready | **Date**: 2026-02-08

---

## 🔗 Webhook Endpoint

```
POST https://qetwrowpllnkucyxoojp.supabase.co/functions/v1/make-server-8061e72e/webhooks/dttracker
```

---

## 🔐 Authentication

```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFldHdyb3dwbGxua3VjeXhvb2pwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg1MzA4MDEsImV4cCI6MjA4NDEwNjgwMX0.kQceGyBrsZr5OCo8zD0Xs4VvLNKH7YaDAdU9M7wmh9c
Content-Type: application/json
```

---

## 📤 Send Offer (With Payment Amount)

```bash
curl -X POST \
  "https://qetwrowpllnkucyxoojp.supabase.co/functions/v1/make-server-8061e72e/webhooks/dttracker" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFldHdyb3dwbGxua3VjeXhvb2pwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg1MzA4MDEsImV4cCI6MjA4NDEwNjgwMX0.kQceGyBrsZr5OCo8zD0Xs4VvLNKH7YaDAdU9M7wmh9c" \
  -d '{
    "eventType": "offer_sent",
    "timestamp": "2026-02-08T10:00:00Z",
    "data": {
      "activation_id": "YOUR_DTTRACKER_CAMPAIGN_UUID",
      "creator_id": "DOBBLETAP_CREATOR_UUID",
      "amount": 50000,
      "deadline": "2026-03-01T23:59:59Z"
    }
  }'
```

**Response**: `{"status": "ok"}`

---

## 📋 Request Creators to Join (Bulk, No Payment)

**NEW**: Request multiple creators to join campaign without specifying payment amounts.

```bash
curl -X POST \
  "https://qetwrowpllnkucyxoojp.supabase.co/functions/v1/make-server-8061e72e/webhooks/dttracker" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFldHdyb3dwbGxua3VjeXhvb2pwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg1MzA4MDEsImV4cCI6MjA4NDEwNjgwMX0.kQceGyBrsZr5OCo8zD0Xs4VvLNKH7YaDAdU9M7wmh9c" \
  -d '{
    "eventType": "creator_request_created",
    "timestamp": "2026-02-08T12:00:00Z",
    "data": {
      "request_id": "YOUR_DTTRACKER_REQUEST_UUID",
      "campaign_type": "Brand Partnership",
      "campaign_brief": "Campaign description",
      "deliverables": ["1 TikTok video", "2 Instagram stories"],
      "posts_per_creator": 3,
      "usage_rights": "Perpetual usage rights",
      "deadline": "2026-03-15",
      "urgency": "medium",
      "contact_person_name": "Your Name",
      "contact_person_email": "you@brand.com",
      "creator_ids": ["DOBBLETAP_CREATOR_UUID"],
      "total_creators": 1
    }
  }'
```

**Response**: `{"success": true, "dobble_tap_request_id": "uuid"}`

**See**: [CREATOR_REQUESTS.md](CREATOR_REQUESTS.md) for full documentation

---

## 🆕 Create Campaign (If Needed)

```bash
curl -X POST \
  "https://qetwrowpllnkucyxoojp.supabase.co/functions/v1/make-server-8061e72e/webhooks/dttracker" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFldHdyb3dwbGxua3VjeXhvb2pwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg1MzA4MDEsImV4cCI6MjA4NDEwNjgwMX0.kQceGyBrsZr5OCo8zD0Xs4VvLNKH7YaDAdU9M7wmh9c" \
  -d '{
    "eventType": "campaign_created",
    "timestamp": "2026-02-08T10:00:00Z",
    "data": {
      "activation_id": "YOUR_DTTRACKER_CAMPAIGN_UUID",
      "title": "Campaign Title",
      "brand": "Brand Name",
      "platform": "tiktok",
      "deliverable": "Campaign description",
      "compensation": 50000
    }
  }'
```

**Response**: `{"status": "ok", "campaignId": "uuid"}`

---

## 🧪 Test Creator

**Handle**: @wickhed7
**Email**: bukolafaduagba@gmail.com
**Dobbletap ID**: `29f99241-53d1-4f78-b9b0-2169f4a15a49`
**DTTracker ID**: `0be6f5e4-208e-4338-8655-8aa6973990b7`

---

## ✅ Expected Responses

| Scenario | Response |
|----------|----------|
| Success | `{"status": "ok"}` |
| Campaign not found | `{"error": "Campaign not found"}` |
| Creator not found | `{"error": "Creator not found"}` |
| Missing fields | `{"error": "Missing campaign ID..."}` |

---

## 🔍 Verify Offer Created

Log into Dobbletap as the creator and check "My Work" page.

---

## 📚 Full Documentation

- **Complete Integration**: [INTEGRATION_COMPLETE_DTTRACKER.md](INTEGRATION_COMPLETE_DTTRACKER.md)
- **Creator Requests Feature**: [CREATOR_REQUESTS.md](CREATOR_REQUESTS.md)
- **Next Steps for Completion**: [CREATOR_REQUESTS_NEXT_STEPS.md](CREATOR_REQUESTS_NEXT_STEPS.md)

---

## 🆘 Troubleshooting

**Offer not visible?**
- Check creator is logged into Dobbletap
- Verify `creator_id` matches Dobbletap user ID
- Check edge function logs for errors

**Campaign not found?**
- Send `campaign_created` webhook first
- Verify `activation_id` matches between requests
- Check campaign exists in Dobbletap database

**Webhook returns error?**
- Verify Authorization header is present
- Check JSON syntax is valid
- Review required fields in payload

---

**Questions?** Contact Dobbletap development team
