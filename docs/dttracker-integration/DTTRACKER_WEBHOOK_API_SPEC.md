# DTTracker Webhook API Specification
**For DTTracker Development Team**

This document specifies the webhook endpoints that DTTracker must implement to receive events from Dobbletap.

---

## Overview

**Base URL**: `https://ucbueapoexnxhttynfzy.supabase.co/functions/v1`

**Authentication**: Bearer token in `Authorization` header

**Content-Type**: `application/json`

**Source Identifier**: All requests include `X-Source: dobble-tap` header

---

## Authentication

All webhook endpoints must verify the bearer token:

```http
Authorization: Bearer 8f1e2f41a4f31059bfd8f35c7e1c72dceb324829e3a9ba49138a8fcf4fd46f0e
X-Source: dobble-tap
Content-Type: application/json
```

**Security Note**: You should also implement HMAC signature verification (see Security section below).

---

## Common Payload Structure

All webhooks follow this structure:

```typescript
{
  "eventType": string,      // Event identifier
  "timestamp": string,      // ISO 8601 timestamp
  "data": {                 // Event-specific data
    // ... varies by event type
  }
}
```

---

## Endpoint 1: Submission Webhook

**Endpoint**: `POST /api/webhooks/submission`

**Purpose**: Receive notifications when creators upload content

**Event Types**:
- `submission_created` - New content uploaded
- `submission_updated` - Content re-uploaded (new version)

### Request Example

```http
POST /api/webhooks/submission HTTP/1.1
Host: ucbueapoexnxhttynfzy.supabase.co
Authorization: Bearer 8f1e2f41a4f31059bfd8f35c7e1c72dceb324829e3a9ba49138a8fcf4fd46f0e
Content-Type: application/json
X-Source: dobble-tap

{
  "eventType": "submission_created",
  "timestamp": "2026-02-07T15:30:00Z",
  "data": {
    "creatorCampaignId": "uuid-123",
    "assetId": "uuid-456",
    "version": 1,
    "assetUrl": "https://storage.example.com/video.mp4",
    "note": "Here's my submission!",
    "submittedAt": "2026-02-07T15:30:00Z",
    "submittedBy": "user-uuid-789"
  }
}
```

### Field Definitions

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `eventType` | string | Yes | Either `submission_created` or `submission_updated` |
| `timestamp` | string (ISO 8601) | Yes | When the event occurred |
| `data.creatorCampaignId` | string (UUID) | Yes | Dobbletap's campaign assignment ID |
| `data.assetId` | string (UUID) | Yes | Dobbletap's asset/content ID |
| `data.version` | number | Yes | Submission version (1, 2, 3...) |
| `data.assetUrl` | string (URL) | No | Public URL to content (if available) |
| `data.note` | string | No | Creator's submission note |
| `data.submittedAt` | string (ISO 8601) | Yes | Submission timestamp |
| `data.submittedBy` | string (UUID) | Yes | User ID who submitted |

### Expected Response

**Success (200/201)**:
```json
{
  "id": "dttracker-submission-id",
  "status": "received"
}
```

**Error (400)**:
```json
{
  "error": "Invalid payload",
  "details": "Missing required field: creatorCampaignId"
}
```

---

## Endpoint 2: Status Change Webhook

**Endpoint**: `POST /api/webhooks/status-change`

**Purpose**: Receive notifications when campaign status changes

**Status Values**:
- `accepted` - Creator accepted the offer
- `declined` - Creator declined the offer
- `cancelled` - Campaign was cancelled
- `in_progress` - Work started
- `submitted` - Content submitted for review
- `completed` - Campaign completed

### Request Example

```http
POST /api/webhooks/status-change HTTP/1.1
Host: ucbueapoexnxhttynfzy.supabase.co
Authorization: Bearer 8f1e2f41a4f31059bfd8f35c7e1c72dceb324829e3a9ba49138a8fcf4fd46f0e
Content-Type: application/json
X-Source: dobble-tap

{
  "eventType": "status_changed",
  "timestamp": "2026-02-07T15:30:00Z",
  "data": {
    "creatorCampaignId": "uuid-123",
    "oldStatus": "pending",
    "newStatus": "accepted",
    "changedBy": "user-uuid-789"
  }
}
```

### Field Definitions

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `eventType` | string | Yes | Always `status_changed` |
| `timestamp` | string (ISO 8601) | Yes | When the event occurred |
| `data.creatorCampaignId` | string (UUID) | Yes | Campaign assignment ID |
| `data.oldStatus` | string | No | Previous status (null for new campaigns) |
| `data.newStatus` | string | Yes | New status |
| `data.changedBy` | string (UUID) | Yes | User who changed the status |

### Expected Response

**Success (200)**:
```json
{
  "id": "dttracker-status-change-id",
  "status": "updated"
}
```

---

## Endpoint 3: Review Decision Webhook

**Endpoint**: `POST /api/webhooks/review-decision`

**Purpose**: Receive notifications when content is reviewed (approved/rejected)

**Decision Values**:
- `approved` - Content approved
- `rejected` - Content rejected, needs revision
- `approved_with_notes` - Approved but has feedback

### Request Example

```http
POST /api/webhooks/review-decision HTTP/1.1
Host: ucbueapoexnxhttynfzy.supabase.co
Authorization: Bearer 8f1e2f41a4f31059bfd8f35c7e1c72dceb324829e3a9ba49138a8fcf4fd46f0e
Content-Type: application/json
X-Source: dobble-tap

{
  "eventType": "review_decision",
  "timestamp": "2026-02-07T15:30:00Z",
  "data": {
    "creatorCampaignId": "uuid-123",
    "assetId": "uuid-456",
    "decision": "approved",
    "feedback": "Great work! Minor note: next time include brand logo earlier.",
    "reviewerType": "agency",
    "reviewedBy": "admin-uuid"
  }
}
```

### Field Definitions

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `eventType` | string | Yes | Always `review_decision` |
| `timestamp` | string (ISO 8601) | Yes | When the review occurred |
| `data.creatorCampaignId` | string (UUID) | Yes | Campaign assignment ID |
| `data.assetId` | string (UUID) | Yes | Asset that was reviewed |
| `data.decision` | string | Yes | `approved`, `rejected`, or `approved_with_notes` |
| `data.feedback` | string | No | Reviewer's feedback/notes |
| `data.reviewerType` | string | Yes | `agency`, `brand`, or `admin` |
| `data.reviewedBy` | string (UUID) | Yes | Reviewer's user ID |

### Expected Response

**Success (200)**:
```json
{
  "id": "dttracker-decision-id",
  "status": "recorded"
}
```

---

## Endpoint 4: Post Submitted Webhook

**Endpoint**: `POST /api/webhooks/post-submitted`

**Purpose**: Receive notifications when creator submits the public post URL

**Platforms**:
- `tiktok`
- `instagram`
- `twitter`
- `youtube`
- `other`

### Request Example

```http
POST /api/webhooks/post-submitted HTTP/1.1
Host: ucbueapoexnxhttynfzy.supabase.co
Authorization: Bearer 8f1e2f41a4f31059bfd8f35c7e1c72dceb324829e3a9ba49138a8fcf4fd46f0e
Content-Type: application/json
X-Source: dobble-tap

{
  "eventType": "post_submitted",
  "timestamp": "2026-02-07T15:30:00Z",
  "data": {
    "creatorCampaignId": "uuid-123",
    "postUrl": "https://www.tiktok.com/@username/video/7123456789",
    "platform": "tiktok",
    "submittedAt": "2026-02-07T15:30:00Z",
    "submittedBy": "user-uuid-789"
  }
}
```

### Field Definitions

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `eventType` | string | Yes | Always `post_submitted` |
| `timestamp` | string (ISO 8601) | Yes | When the event occurred |
| `data.creatorCampaignId` | string (UUID) | Yes | Campaign assignment ID |
| `data.postUrl` | string (URL) | Yes | Public URL of the posted content |
| `data.platform` | string | Yes | Platform where content was posted |
| `data.submittedAt` | string (ISO 8601) | Yes | When URL was submitted |
| `data.submittedBy` | string (UUID) | Yes | User who submitted |

**Contest Entry Variation**:

For contest entries, the payload includes additional fields:

```json
{
  "eventType": "post_submitted",
  "timestamp": "2026-02-07T15:30:00Z",
  "data": {
    "entryId": "contest-entry-uuid",
    "campaignId": "campaign-uuid",
    "creatorId": "user-uuid",
    "postUrl": "https://www.tiktok.com/@username/video/7123456789",
    "platform": "tiktok",
    "note": "My contest entry!",
    "status": "pending"
  }
}
```

### Expected Response

**Success (200)**:
```json
{
  "id": "dttracker-post-id",
  "status": "received"
}
```

---

## Endpoint 5: Campaign Completed Webhook

**Endpoint**: `POST /api/webhooks/campaign-completed`

**Purpose**: Receive notifications when campaign is completed and creator is paid

**Status Values**:
- `completed` - Successfully completed and paid
- `failed` - Payment failed
- `cancelled` - Campaign cancelled before completion

### Request Example

```http
POST /api/webhooks/campaign-completed HTTP/1.1
Host: ucbueapoexnxhttynfzy.supabase.co
Authorization: Bearer 8f1e2f41a4f31059bfd8f35c7e1c72dceb324829e3a9ba49138a8fcf4fd46f0e
Content-Type: application/json
X-Source: dobble-tap

{
  "eventType": "campaign_completed",
  "timestamp": "2026-02-07T15:30:00Z",
  "data": {
    "creatorCampaignId": "uuid-123",
    "status": "completed",
    "completedAt": "2026-02-07T15:30:00Z",
    "paymentAmount": 50000,
    "paymentCurrency": "NGN",
    "paymentReference": "PYSK_trans_123456"
  }
}
```

### Field Definitions

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `eventType` | string | Yes | Always `campaign_completed` |
| `timestamp` | string (ISO 8601) | Yes | When the event occurred |
| `data.creatorCampaignId` | string (UUID) | Yes | Campaign assignment ID |
| `data.status` | string | Yes | `completed`, `failed`, or `cancelled` |
| `data.completedAt` | string (ISO 8601) | Yes | Completion timestamp |
| `data.paymentAmount` | number | No | Amount paid (in smallest currency unit, e.g., kobo for NGN) |
| `data.paymentCurrency` | string | No | Currency code (ISO 4217) |
| `data.paymentReference` | string | No | Payment gateway reference |
| `data.failureReason` | string | No | Reason for failure (if status is `failed`) |

### Expected Response

**Success (200)**:
```json
{
  "id": "dttracker-completion-id",
  "status": "recorded"
}
```

---

## Endpoint 6: Verification Completed Webhook

**Endpoint**: `POST /api/webhooks/verification-completed`

**Purpose**: Receive verification results for contest entries and SM panel tasks

**Verification Types**:
- Contest entry verification
- SM panel task verification

### Request Example (Contest Entry)

```http
POST /api/webhooks/verification-completed HTTP/1.1
Host: ucbueapoexnxhttynfzy.supabase.co
Authorization: Bearer 8f1e2f41a4f31059bfd8f35c7e1c72dceb324829e3a9ba49138a8fcf4fd46f0e
Content-Type: application/json
X-Source: dobble-tap

{
  "eventType": "verification_completed",
  "timestamp": "2026-02-07T15:30:00Z",
  "data": {
    "entryId": "contest-entry-uuid",
    "campaignId": "campaign-uuid",
    "verificationType": "contest_entry",
    "verificationStatus": "verified",
    "verificationResults": {
      "soundVerified": true,
      "briefCompliance": true,
      "engagementVerified": true,
      "metrics": {
        "views": 15000,
        "likes": 1200,
        "comments": 45,
        "shares": 30
      }
    },
    "verifiedAt": "2026-02-07T15:30:00Z"
  }
}
```

### Request Example (SM Panel)

```http
POST /api/webhooks/verification-completed HTTP/1.1
Host: ucbueapoexnxhttynfzy.supabase.co
Authorization: Bearer 8f1e2f41a4f31059bfd8f35c7e1c72dceb324829e3a9ba49138a8fcf4fd46f0e
Content-Type: application/json
X-Source: dobble-tap

{
  "eventType": "verification_completed",
  "timestamp": "2026-02-07T15:30:00Z",
  "data": {
    "submissionId": "sm-panel-submission-uuid",
    "campaignId": "campaign-uuid",
    "verificationType": "sm_panel",
    "verificationStatus": "verified",
    "verificationResults": {
      "taskCompletedVerified": true,
      "screenshotVerified": true,
      "authenticityScore": 0.95,
      "details": [
        {
          "metric": "task_completion",
          "verified": true,
          "confidence": 0.98
        }
      ]
    },
    "verifiedAt": "2026-02-07T15:30:00Z"
  }
}
```

### Field Definitions

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `eventType` | string | Yes | Always `verification_completed` |
| `timestamp` | string (ISO 8601) | Yes | When the event occurred |
| `data.entryId` | string (UUID) | Yes* | Contest entry ID (*for contest entries) |
| `data.submissionId` | string (UUID) | Yes* | SM panel submission ID (*for SM panel) |
| `data.campaignId` | string (UUID) | Yes | Campaign ID |
| `data.verificationType` | string | Yes | `contest_entry` or `sm_panel` |
| `data.verificationStatus` | string | Yes | `verified`, `failed`, or `pending` |
| `data.verificationResults` | object | Yes | Verification details (structure varies by type) |
| `data.verifiedAt` | string (ISO 8601) | Yes | Verification timestamp |

### Expected Response

**Success (200)**:
```json
{
  "id": "dttracker-verification-id",
  "status": "recorded"
}
```

---

## Error Responses

All endpoints should return appropriate HTTP status codes:

### 200 OK
Successfully received and processed the webhook.

### 400 Bad Request
Invalid payload or missing required fields.

```json
{
  "error": "Bad Request",
  "message": "Missing required field: creatorCampaignId",
  "field": "creatorCampaignId"
}
```

### 401 Unauthorized
Invalid or missing authentication token.

```json
{
  "error": "Unauthorized",
  "message": "Invalid or missing bearer token"
}
```

### 422 Unprocessable Entity
Valid payload but business logic rejection.

```json
{
  "error": "Unprocessable Entity",
  "message": "Campaign not found with ID: uuid-123"
}
```

### 500 Internal Server Error
Server error on DTTracker side.

```json
{
  "error": "Internal Server Error",
  "message": "Failed to process webhook"
}
```

---

## Retry Logic

**Important**: Dobbletap will retry failed webhooks automatically.

**Retry Schedule**:
- Attempt 1: Immediate
- Attempt 2: 1 second later
- Attempt 3: 5 seconds later
- Attempt 4: 30 seconds later
- Attempt 5: 2 minutes later
- Attempt 6: 10 minutes later

**After 6 failed attempts**, the webhook is marked as permanently failed.

**What this means for DTTracker**:
- Implement idempotency - same event might be sent multiple times
- Use `creatorCampaignId` + `eventType` + `timestamp` as idempotency key
- Return 200 OK if event already processed (don't create duplicates)

---

## Security: HMAC Signature Verification

**Important**: DTTracker should implement HMAC signature verification for webhook security.

### How Dobbletap Will Sign Webhooks

Once implemented, Dobbletap will add this header:

```http
X-DTTracker-Signature: <hmac-sha256-hex-signature>
```

### Verification Algorithm

```typescript
// Pseudocode for DTTracker to verify signature
function verifySignature(rawBody: string, signature: string, secret: string): boolean {
  const expectedSignature = hmacSHA256(rawBody, secret).toHex();
  return signature === expectedSignature;
}
```

### Implementation Example (Node.js)

```javascript
const crypto = require('crypto');

function verifyDobbleTapWebhook(req) {
  const signature = req.headers['x-dttracker-signature'];
  const secret = process.env.DTTRACKER_WEBHOOK_SECRET;
  const rawBody = req.rawBody; // Get raw request body

  if (!signature || !secret) {
    return false;
  }

  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(rawBody)
    .digest('hex');

  return signature === expectedSignature;
}

// Usage in endpoint
app.post('/api/webhooks/submission', (req, res) => {
  if (!verifyDobbleTapWebhook(req)) {
    return res.status(401).json({ error: 'Invalid signature' });
  }

  // Process webhook...
});
```

**Shared Secret**: You'll need to provide a webhook secret that both systems will use.

---

## Testing

### Test Endpoint Availability

Once you've implemented the endpoints, we can test them with:

```bash
# Test submission endpoint
curl -X POST \
  https://ucbueapoexnxhttynfzy.supabase.co/functions/v1/api/webhooks/submission \
  -H "Authorization: Bearer 8f1e2f41a4f31059bfd8f35c7e1c72dceb324829e3a9ba49138a8fcf4fd46f0e" \
  -H "Content-Type: application/json" \
  -H "X-Source: dobble-tap" \
  -d '{
    "eventType": "submission_created",
    "timestamp": "2026-02-07T15:00:00Z",
    "data": {
      "creatorCampaignId": "test-123",
      "assetId": "test-456",
      "version": 1,
      "submittedAt": "2026-02-07T15:00:00Z",
      "submittedBy": "test-user"
    }
  }'
```

### Expected Test Responses

**Before implementation**: HTTP 404
**After implementation**: HTTP 200/201 with JSON response

---

## Implementation Checklist

- [ ] **Endpoint 1**: POST /api/webhooks/submission
- [ ] **Endpoint 2**: POST /api/webhooks/status-change
- [ ] **Endpoint 3**: POST /api/webhooks/review-decision
- [ ] **Endpoint 4**: POST /api/webhooks/post-submitted
- [ ] **Endpoint 5**: POST /api/webhooks/campaign-completed
- [ ] **Endpoint 6**: POST /api/webhooks/verification-completed
- [ ] **Authentication**: Verify bearer token
- [ ] **Idempotency**: Handle duplicate events
- [ ] **Error Handling**: Return proper HTTP status codes
- [ ] **Logging**: Log all webhook receipts for debugging
- [ ] **HMAC Verification**: Implement signature verification (optional but recommended)

---

## Questions?

If DTTracker team has questions about:
- **Payload formats**: Reference this spec or ask for clarification
- **Field meanings**: See Field Definitions in each section
- **Testing**: We can provide test payloads and help verify
- **Timeline**: When do you need this by?

---

## Contact

**Dobbletap Project**: qetwrowpllnkucyxoojp
**DTTracker Project**: ucbueapoexnxhttynfzy
**API Key (for testing)**: `8f1e2f41a4f31059bfd8f35c7e1c72dceb324829e3a9ba49138a8fcf4fd46f0e`

**Once implemented, please notify us so we can run integration tests.**
