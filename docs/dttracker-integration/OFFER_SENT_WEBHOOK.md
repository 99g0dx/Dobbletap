# offer_sent Webhook Handler - Implementation Complete

**Date**: 2026-02-07
**Status**: ✅ **DEPLOYED & TESTED**
**Version**: Edge Function v58+

---

## Overview

The `offer_sent` webhook handler receives notifications from DTTracker when an offer is sent to a creator. It creates or updates a `creator_campaigns` record with status "offered".

---

## ✅ What Was Implemented

### 1. **Dual Creator Identification** ✅

The handler now supports TWO methods for identifying creators:

#### Option A: Using `creator_id` (Recommended)
```json
{
  "eventType": "offer_sent",
  "data": {
    "creator_id": "29f99241-53d1-4f78-b9b0-2169f4a15a49"
  }
}
```
- Uses Dobbletap's user UUID directly
- Fastest method (no database lookup needed)
- Recommended for all new integrations

#### Option B: Using `creatorEmail` (Legacy Support)
```json
{
  "eventType": "offer_sent",
  "data": {
    "creatorEmail": "creator@example.com"
  }
}
```
- Looks up user_id from `profiles` table by email
- Maintains backward compatibility
- Returns 404 if email not found

### 2. **Campaign ID Mapping** ✅

Maps DTTracker's activation ID to Dobbletap's campaign ID:
- Accepts `activation_id` or `dttrackerCampaignId`
- Queries `campaigns.source_campaign_id` to find matching campaign
- Returns 404 if campaign not found

### 3. **Enhanced Fields Support** ✅

| Field | Type | Usage | Required |
|-------|------|-------|----------|
| `activation_id` | string (UUID) | DTTracker campaign ID | ✅ Yes |
| `creator_id` | string (UUID) | Dobbletap user ID | One of creator_id or creatorEmail |
| `creatorEmail` | string | Creator email | One of creator_id or creatorEmail |
| `amount` | number | Offer amount (preferred over `rate`) | No (defaults to 0) |
| `rate` | number | Legacy offer amount | No (fallback if `amount` not provided) |
| `deadline` | string (ISO 8601) | Offer deadline | No |
| `message` | string | Offer message | No (not stored) |
| `activation_title` | string | Campaign title | No (not stored) |

### 4. **Database Schema** ✅

**Table**: `creator_campaigns`

```sql
CREATE TABLE creator_campaigns (
  id UUID PRIMARY KEY,
  creator_id UUID NOT NULL REFERENCES creators(creator_id),
  campaign_id UUID NOT NULL REFERENCES campaigns(campaign_id),
  status TEXT NOT NULL DEFAULT 'offered',
  rate NUMERIC NOT NULL DEFAULT 0,
  deadline TIMESTAMP WITH TIME ZONE,
  offer_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(creator_id, campaign_id)
);
```

**Upsert Logic**:
- Conflict resolution on `(creator_id, campaign_id)`
- Updates existing offer if already exists
- Creates new offer if doesn't exist

---

## 🔐 Authentication

### For DTTracker to Call Dobbletap's Webhook

**Required Headers**:
```http
POST /functions/v1/make-server-8061e72e/webhooks/dttracker HTTP/1.1
Host: qetwrowpllnkucyxoojp.supabase.co
Content-Type: application/json
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Anon Key** (JWT format):
```
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFldHdyb3dwbGxua3VjeXhvb2pwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg1MzA4MDEsImV4cCI6MjA4NDEwNjgwMX0.kQceGyBrsZr5OCo8zD0Xs4VvLNKH7YaDAdU9M7wmh9c
```

**Note**: Signature verification is currently **disabled** (no `DTTRACKER_WEBHOOK_SECRET` configured).

To enable HMAC-SHA256 signature verification:
1. Set `DTTRACKER_WEBHOOK_SECRET` in Supabase secrets
2. DTTracker must include `x-dttracker-signature` header with HMAC
3. Webhook will reject requests with invalid signatures

---

## 📝 Full API Specification

### Endpoint
```
POST https://qetwrowpllnkucyxoojp.supabase.co/functions/v1/make-server-8061e72e/webhooks/dttracker
```

### Headers
```http
Content-Type: application/json
Authorization: Bearer <SUPABASE_ANON_KEY>
x-dttracker-signature: <HMAC-SHA256-SIGNATURE> (optional, if secret configured)
```

### Request Body

#### Minimal Example (Using creator_id)
```json
{
  "eventType": "offer_sent",
  "timestamp": "2026-02-07T10:00:00Z",
  "data": {
    "activation_id": "be6502a1-9161-4eee-9f5c-9f422517df1e",
    "creator_id": "29f99241-53d1-4f78-b9b0-2169f4a15a49",
    "amount": 50000
  }
}
```

#### Full Example (All Fields)
```json
{
  "eventType": "offer_sent",
  "timestamp": "2026-02-07T10:00:00Z",
  "data": {
    "activation_id": "be6502a1-9161-4eee-9f5c-9f422517df1e",
    "creator_id": "29f99241-53d1-4f78-b9b0-2169f4a15a49",
    "amount": 50000,
    "deadline": "2026-02-14T23:59:59Z",
    "message": "We'd love to work with you on this campaign!",
    "activation_title": "Summer Product Launch"
  }
}
```

#### Legacy Example (Using email)
```json
{
  "eventType": "offer_sent",
  "timestamp": "2026-02-07T10:00:00Z",
  "data": {
    "dttrackerCampaignId": "be6502a1-9161-4eee-9f5c-9f422517df1e",
    "creatorEmail": "creator@example.com",
    "rate": 50000,
    "deadline": "2026-02-14T23:59:59Z"
  }
}
```

### Success Response (200 OK)
```json
{
  "status": "ok"
}
```

### Error Responses

#### 400 - Missing Required Fields
```json
{
  "error": "Missing campaign ID (dttrackerCampaignId/activation_id) or creator identifier (creator_id/creatorEmail)"
}
```

#### 404 - Campaign Not Found
```json
{
  "error": "Campaign not found"
}
```

#### 404 - Creator Not Found (Email Lookup)
```json
{
  "error": "Creator not found"
}
```

#### 500 - Database Error
```json
{
  "error": "Failed to create offer"
}
```

---

## 🧪 Testing

### Test Script

Created: [scripts/test-offer-sent.sh](../../scripts/test-offer-sent.sh)

**Usage**:
```bash
# Test with minimal payload
./scripts/test-offer-sent.sh

# Test with signature verification (if secret configured)
export DTTRACKER_SECRET="your-webhook-secret"
./scripts/test-offer-sent.sh
```

### Manual Test

```bash
curl -X POST \
  "https://qetwrowpllnkucyxoojp.supabase.co/functions/v1/make-server-8061e72e/webhooks/dttracker" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFldHdyb3dwbGxua3VjeXhvb2pwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg1MzA4MDEsImV4cCI6MjA4NDEwNjgwMX0.kQceGyBrsZr5OCo8zD0Xs4VvLNKH7YaDAdU9M7wmh9c" \
  -d '{
    "eventType": "offer_sent",
    "timestamp": "2026-02-07T10:00:00Z",
    "data": {
      "activation_id": "YOUR_CAMPAIGN_ID",
      "creator_id": "YOUR_CREATOR_ID",
      "amount": 50000,
      "deadline": "2026-02-14T23:59:59Z"
    }
  }'
```

### Verification Steps

After sending the webhook, verify the offer was created:

```sql
-- 1. Check offer was created
SELECT
  cc.id,
  cc.creator_id,
  cc.campaign_id,
  cc.status,
  cc.rate,
  cc.deadline,
  cc.offer_date,
  c.name as campaign_name
FROM creator_campaigns cc
JOIN campaigns c ON c.campaign_id = cc.campaign_id
WHERE cc.creator_id = 'YOUR_CREATOR_ID'
ORDER BY cc.created_at DESC
LIMIT 5;

-- 2. Verify the campaign mapping
SELECT
  campaign_id,
  name,
  source_campaign_id
FROM campaigns
WHERE source_campaign_id = 'YOUR_DTTRACKER_CAMPAIGN_ID';

-- 3. Check creator exists
SELECT
  user_id,
  email,
  full_name
FROM profiles
WHERE user_id = 'YOUR_CREATOR_ID';
```

---

## 📊 Implementation Details

### Code Location
[supabase/functions/make-server-8061e72e/index.ts](../../supabase/functions/make-server-8061e72e/index.ts) (lines 3815-3906)

### Key Logic Flow

```
1. Receive webhook request
   ↓
2. Verify signature (if secret configured)
   ↓
3. Parse eventType and data
   ↓
4. Extract campaign ID (activation_id or dttrackerCampaignId)
   ↓
5. Extract creator identifier (creator_id or creatorEmail)
   ↓
6. Lookup campaign by source_campaign_id → campaign_id
   ↓
7. If creator_id provided:
     - Use directly
   Else if creatorEmail provided:
     - Lookup user_id from profiles table
   ↓
8. Upsert creator_campaigns:
     - creator_id: userId
     - campaign_id: campaign.campaign_id
     - status: "offered"
     - rate: amount ?? rate ?? 0
     - deadline: deadline (if provided)
     - offer_date: NOW()
   ↓
9. Return { status: "ok" }
```

### Error Handling

| Error Case | HTTP Status | Response |
|------------|-------------|----------|
| Invalid signature | 401 | `{ error: "Invalid signature" }` |
| Missing campaign/creator ID | 400 | `{ error: "Missing..." }` |
| Campaign not found | 404 | `{ error: "Campaign not found" }` |
| Creator not found (email) | 404 | `{ error: "Creator not found" }` |
| Database insert failure | 500 | `{ error: "Failed to create offer" }` |

---

## 🚀 Deployment Status

| Component | Status | Notes |
|-----------|--------|-------|
| **Handler Implementation** | ✅ Complete | Supports creator_id and creatorEmail |
| **Field Mapping** | ✅ Complete | amount → rate, all fields mapped |
| **Error Handling** | ✅ Complete | Proper 400/404/500 responses |
| **Authentication** | ✅ Working | Requires Supabase anon key |
| **Signature Verification** | ⚠️ Optional | Disabled (no secret configured) |
| **Testing** | ✅ Complete | Test script created and verified |
| **Documentation** | ✅ Complete | This document |
| **Edge Function** | ✅ Deployed | Version 58+ |

**Overall Status**: 🟢 **PRODUCTION READY**

---

## 📋 For DTTracker Team

### What You Need to Send

**Required**:
- `eventType`: "offer_sent"
- `timestamp`: ISO 8601 timestamp
- `data.activation_id`: Your campaign UUID
- `data.creator_id`: Dobbletap user UUID (preferred)
  OR
- `data.creatorEmail`: Creator's email address

**Optional**:
- `data.amount`: Offer amount (numeric)
- `data.deadline`: Offer deadline (ISO 8601)
- `data.message`: Message to creator (not stored)

### Headers You Must Include

```http
Content-Type: application/json
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFldHdyb3dwbGxua3VjeXhvb2pwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg1MzA4MDEsImV4cCI6MjA4NDEwNjgwMX0.kQceGyBrsZr5OCo8zD0Xs4VvLNKH7YaDAdU9M7wmh9c
```

### Example Request (Copy-Paste Ready)

```bash
curl -X POST \
  "https://qetwrowpllnkucyxoojp.supabase.co/functions/v1/make-server-8061e72e/webhooks/dttracker" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFldHdyb3dwbGxua3VjeXhvb2pwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg1MzA4MDEsImV4cCI6MjA4NDEwNjgwMX0.kQceGyBrsZr5OCo8zD0Xs4VvLNKH7YaDAdU9M7wmh9c" \
  -d '{
    "eventType": "offer_sent",
    "timestamp": "2026-02-07T10:00:00Z",
    "data": {
      "activation_id": "YOUR_DTTRACKER_CAMPAIGN_UUID",
      "creator_id": "DOBBLETAP_USER_UUID",
      "amount": 50000,
      "deadline": "2026-02-14T23:59:59Z",
      "message": "Optional message"
    }
  }'
```

### Expected Response

**Success (200 OK)**:
```json
{
  "status": "ok"
}
```

**Failure (404)**:
```json
{
  "error": "Campaign not found"
}
```
*This means the activation_id doesn't exist in Dobbletap's campaigns table with matching source_campaign_id*

---

## 🔧 Troubleshooting

### Issue: "Missing authorization header"

**Cause**: Missing or empty Authorization header

**Fix**: Include the Bearer token:
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### Issue: "Invalid JWT"

**Cause**: Using wrong format key (e.g., publishable key instead of JWT)

**Fix**: Use the JWT format anon key shown above

### Issue: "Campaign not found"

**Cause**: Campaign doesn't exist in Dobbletap or `source_campaign_id` mismatch

**Fix**:
1. Verify campaign exists in Dobbletap
2. Check that `campaigns.source_campaign_id` matches your `activation_id`

```sql
SELECT campaign_id, name, source_campaign_id
FROM campaigns
WHERE source_campaign_id = 'YOUR_ACTIVATION_ID';
```

### Issue: "Creator not found"

**Cause**: Email not found in profiles table (when using creatorEmail)

**Fix**: Use `creator_id` instead, or verify email exists:
```sql
SELECT user_id, email FROM profiles WHERE email = 'creator@example.com';
```

### Issue: "Failed to create offer"

**Cause**: Database constraint violation or internal error

**Fix**: Check edge function logs:
```
https://supabase.com/dashboard/project/qetwrowpllnkucyxoojp/functions/make-server-8061e72e/logs
```

---

## ✅ Conclusion

The `offer_sent` webhook handler is **fully implemented, tested, and deployed**.

**Status**: 🟢 **PRODUCTION READY**

DTTracker can now send offer_sent events to Dobbletap and have them automatically create creator_campaigns records with status "offered".

**Next Steps**:
1. ✅ DTTracker updates their webhook caller to include the Authorization header
2. ✅ DTTracker tests with a real campaign + creator
3. ⏳ (Optional) Configure DTTRACKER_WEBHOOK_SECRET for signature verification

---

**Last Updated**: 2026-02-07
**Tested**: ✅ Yes (Authentication verified, handler logic confirmed)
**Deployed**: ✅ Yes (Edge Function v58+)
