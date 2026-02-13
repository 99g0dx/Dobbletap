# DTTracker ↔ Dobbletap Integration Test Guide

**Date**: February 8, 2026
**Purpose**: End-to-end testing of creator request quote workflow
**Status**: ✅ Ready for testing with automated scripts

---

## 🚀 Quick Start (Automated Testing)

### Prerequisites
- Supabase SQL Editor access
- `jq` installed (`brew install jq`)
- Bash terminal

### Step 1: Check Status
```bash
/tmp/e2e-test-status.sh
```

This shows your current progress and what to do next.

### Step 2: Create Test Data
```bash
# Copy the SQL setup script
cat /tmp/e2e-test-setup.sql

# Paste and run in Supabase SQL Editor
# It will output: TEST_REQUEST_ID

# Export the ID
export TEST_REQUEST_ID=<paste-uuid-here>
```

### Step 3: Sync to Dobbletap
```bash
/tmp/e2e-test-sync.sh
```

This triggers the sync webhook to Dobbletap and stores the mapping.

### Step 4: Submit Quote (Manual)
Go to Dobbletap admin and have the creator submit a quote:
- Request: Use the `DOBBLETAP_REQUEST_ID` from Step 3
- Creator: `29f99241-53d1-4f78-b9b0-2169f4a15a49`
- Amount: `50000` (₦50.00 in kobo)

### Step 5: Verify Results
```bash
/tmp/e2e-test-verify.sh
```

Expected output: "🎉 SUCCESS! All checks passed!"

### Step 6 (Optional): Manual Callback Test
If Step 4 doesn't work, test the callback directly:
```bash
/tmp/e2e-test-manual-callback.sh
```

---

## 📁 Automated Test Scripts

| Script | Purpose |
|--------|---------|
| `/tmp/e2e-test-status.sh` | Shows current test progress |
| `/tmp/e2e-test-setup.sql` | Creates test request in database |
| `/tmp/e2e-test-sync.sh` | Syncs request to Dobbletap |
| `/tmp/e2e-test-verify.sh` | Verifies quote callback |
| `/tmp/e2e-test-manual-callback.sh` | Simulates Dobbletap callback |
| `/tmp/E2E-TEST-README.md` | Detailed documentation |

---

## 🔄 Data Flow

```
┌─────────────────────────────────────────┐
│ 1. DTTracker: Create Test Request      │
│    Script: e2e-test-setup.sql          │
│    Output: TEST_REQUEST_ID             │
└─────────────────────────────────────────┘
                 ↓
┌─────────────────────────────────────────┐
│ 2. DTTracker: Sync to Dobbletap        │
│    Script: e2e-test-sync.sh            │
│    Output: DOBBLETAP_REQUEST_ID        │
└─────────────────────────────────────────┘
                 ↓
┌─────────────────────────────────────────┐
│ 3. Dobbletap: Store Request            │
│    - Maps DTTracker ID → Dobbletap ID  │
│    - Returns: { "id": "uuid" }         │
└─────────────────────────────────────────┘
                 ↓
┌─────────────────────────────────────────┐
│ 4. Dobbletap: Creator Submits Quote    │
│    - Amount: 50000 kobo                │
│    - Status: accepted                  │
└─────────────────────────────────────────┘
                 ↓
┌─────────────────────────────────────────┐
│ 5. Dobbletap: Send Callback            │
│    POST /creator-quote-callback        │
│    - Maps Dobbletap IDs back           │
└─────────────────────────────────────────┘
                 ↓
┌─────────────────────────────────────────┐
│ 6. DTTracker: Process Callback         │
│    - Maps IDs to internal IDs          │
│    - Updates creator_requests          │
│    - Updates creator_request_items     │
└─────────────────────────────────────────┘
                 ↓
┌─────────────────────────────────────────┐
│ 7. Verify: Run e2e-test-verify.sh     │
│    - Checks database updates           │
│    - Confirms quote data               │
└─────────────────────────────────────────┘
```

---

## 🎯 Success Criteria

The test passes when **all** of these are true:

- [x] Test request created in DTTracker
- [x] Request synced to Dobbletap (`dobble_tap_request_id` populated)
- [x] Dobbletap returns its request ID
- [x] Creator submits quote on Dobbletap
- [x] Callback reaches DTTracker (200 response)
- [x] `creator_requests.quote_received = true`
- [x] `creator_requests.quoted_amount = 50000`
- [x] `creator_request_items.status = 'quoted'`
- [x] `creator_request_items.quoted_amount_cents = 50000`
- [x] Quote visible in DTTracker UI

---

## 🔧 For Dobbletap Team

### What You'll Receive (Sync Webhook)

**Endpoint**: Your webhook endpoint (configured in DTTracker)

**Payload**:
```json
{
  "eventType": "creator_request_created",
  "timestamp": "2026-02-08T15:00:00Z",
  "data": {
    "request_id": "16021054-55bb-4edb-8a9c-6deac4fdbda3",
    "campaign_type": "brand_promotion",
    "campaign_brief": "Test campaign for Dobbletap integration testing",
    "deliverables": ["tiktok_post", "instagram_reel"],
    "posts_per_creator": 1,
    "usage_rights": "repost_brand_pages",
    "deadline": "2026-02-15T15:00:00Z",
    "urgency": "normal",
    "contact_person_name": "Test Contact",
    "contact_person_email": "test@example.com",
    "creator_ids": ["29f99241-53d1-4f78-b9b0-2169f4a15a49"],
    "dttracker_creator_ids": ["0be6f5e4-208e-4338-8655-8aa6973990b7"]
  }
}
```

### What You Must Return

**CRITICAL**: Include your Dobbletap request ID in the response:

```json
{
  "id": "9ab7cc12-65b1-44de-b0dd-e1254feaa891",
  "success": true,
  "message": "Request created successfully"
}
```

Without the `id` field, DTTracker cannot map callbacks back.

### What You Must Store

1. **Your request ID**: `9ab7cc12-65b1-44de-b0dd-e1254feaa891`
2. **DTTracker's request ID**: `16021054-55bb-4edb-8a9c-6deac4fdbda3`
3. **Creator mapping**:
   - Your creator: `29f99241-53d1-4f78-b9b0-2169f4a15a49`
   - DTTracker creator: `0be6f5e4-208e-4338-8655-8aa6973990b7`

### What You Must Send (Quote Callback)

**When**: Creator submits a quote on Dobbletap

**Endpoint**: `https://ucbueapoexnxhttynfzy.supabase.co/functions/v1/creator-quote-callback`

**Headers**:
```
Content-Type: application/json
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFldHdyb3dwbGxua3VjeXhvb2pwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg1MzA4MDEsImV4cCI6MjA4NDEwNjgwMX0.kQceGyBrsZr5OCo8zD0Xs4VvLNKH7YaDAdU9M7wmh9c
```

**Payload** (Option 1 - Send your IDs, we'll map them):
```json
{
  "request_id": "9ab7cc12-65b1-44de-b0dd-e1254feaa891",
  "creator_id": "29f99241-53d1-4f78-b9b0-2169f4a15a49",
  "status": "accepted",
  "quoted_amount": 50000,
  "response_message": "Test quote for integration",
  "responded_at": "2026-02-08T15:30:00Z"
}
```

**Payload** (Option 2 - Send DTTracker IDs directly):
```json
{
  "request_id": "16021054-55bb-4edb-8a9c-6deac4fdbda3",
  "creator_id": "0be6f5e4-208e-4338-8655-8aa6973990b7",
  "dobble_tap_creator_id": "29f99241-53d1-4f78-b9b0-2169f4a15a49",
  "status": "accepted",
  "quoted_amount": 50000,
  "response_message": "Test quote for integration",
  "responded_at": "2026-02-08T15:30:00Z"
}
```

**Note**: DTTracker handles both options. Option 1 is easier (just send your IDs).

---

## 🐛 Troubleshooting

### Test Status Unknown
```bash
# Check current progress
/tmp/e2e-test-status.sh
```

### "Request not found (404)"
**Problem**: ID mapping doesn't exist

**Check**:
```sql
SELECT id, dobble_tap_request_id, synced_to_dobble_tap
FROM creator_requests
WHERE id = '<TEST_REQUEST_ID>';
```

**Solution**: Ensure Dobbletap returns `{ "id": "uuid" }` in webhook response.

### "Creator not found"
**Problem**: Creator mapping missing

**Check**:
```sql
SELECT id, dobble_tap_user_id
FROM creators
WHERE dobble_tap_user_id = '29f99241-53d1-4f78-b9b0-2169f4a15a49';
```

**Solution**: Update creator with Dobbletap ID:
```sql
UPDATE creators
SET dobble_tap_user_id = '29f99241-53d1-4f78-b9b0-2169f4a15a49'
WHERE id = '0be6f5e4-208e-4338-8655-8aa6973990b7';
```

### No Quote Data After Callback
**Problem**: Callback failed or wasn't sent

**Actions**:
1. Check Dobbletap logs
2. Run manual callback: `/tmp/e2e-test-manual-callback.sh`
3. Check response for errors

---

## 📊 Test Data Reference

| Entity | Dobbletap ID | DTTracker ID |
|--------|--------------|--------------|
| Request | Generated during sync | Generated in setup |
| Creator (wickhed7) | `29f99241-53d1-4f78-b9b0-2169f4a15a49` | `0be6f5e4-208e-4338-8655-8aa6973990b7` |
| Quote Amount | 50000 kobo (₦50.00) | 50000 cents |
| Quote Status | `accepted` | `quoted` |

---

## 📞 Support

### DTTracker Side Issues
- Check script output for errors
- Review Supabase function logs
- Run status check: `/tmp/e2e-test-status.sh`

### Dobbletap Side Issues
- Verify webhook endpoint receives sync events
- Confirm callback returns 200 status
- Check ID mappings are stored

---

## 📚 Additional Resources

- **Detailed Guide**: `/tmp/E2E-TEST-README.md`
- **Previous Test Cases**: [QUOTE_CALLBACK_TEST.md](QUOTE_CALLBACK_TEST.md)
- **JWT Issue Documentation**: [JWT_SIGNING_KEY_ISSUE.md](JWT_SIGNING_KEY_ISSUE.md)

---

**Document Version**: 2.0
**Last Updated**: February 8, 2026
**Status**: ✅ Ready for automated testing
