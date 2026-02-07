# DTTracker Webhook Implementation - Executive Summary

**To**: DTTracker Development Team
**From**: Dobbletap
**Subject**: Webhook Endpoint Implementation Required
**Priority**: High - Blocking Integration

---

## TL;DR

Dobbletap is ready to send you data, but your webhook endpoints don't exist yet (all returning 404).

**We need you to implement 6 webhook endpoints** to receive:
- Content submissions
- Campaign status updates
- Review decisions
- Post URLs
- Payment completions
- Verification results

---

## Current Status

✅ **Dobbletap Side**: 100% ready to send webhooks
❌ **DTTracker Side**: 0% ready - endpoints return 404

**Test Results** (2026-02-07):
```bash
POST /api/webhooks/submission             → 404 Not Found
POST /api/webhooks/status-change          → 404 Not Found
POST /api/webhooks/review-decision        → 404 Not Found
POST /api/webhooks/post-submitted         → 404 Not Found
POST /api/webhooks/campaign-completed     → 404 Not Found
POST /api/webhooks/verification-completed → 404 Not Found
```

---

## What You Need to Implement

### 6 Webhook Endpoints

**Base URL**: `https://ucbueapoexnxhttynfzy.supabase.co/functions/v1`

| Endpoint | Purpose | When It's Called |
|----------|---------|------------------|
| `POST /api/webhooks/submission` | Content uploaded | Creator uploads video/content |
| `POST /api/webhooks/status-change` | Status changes | Creator accepts/declines/completes |
| `POST /api/webhooks/review-decision` | Content reviewed | Admin approves/rejects content |
| `POST /api/webhooks/post-submitted` | Post URL shared | Creator submits public post link |
| `POST /api/webhooks/campaign-completed` | Payment made | Creator gets paid via Paystack |
| `POST /api/webhooks/verification-completed` | Verification done | Contest/SM panel verified |

### Authentication Required

All requests will include:
```http
Authorization: Bearer 8f1e2f41a4f31059bfd8f35c7e1c72dceb324829e3a9ba49138a8fcf4fd46f0e
X-Source: dobble-tap
Content-Type: application/json
```

### Payload Format

All webhooks send this structure:
```json
{
  "eventType": "submission_created",
  "timestamp": "2026-02-07T15:30:00Z",
  "data": {
    // Event-specific fields
  }
}
```

---

## Example: Content Submission Webhook

When a creator uploads content, you'll receive:

```json
POST /api/webhooks/submission
Authorization: Bearer 8f1e2f41a4f31059bfd8f35c7e1c72dceb324829e3a9ba49138a8fcf4fd46f0e
Content-Type: application/json

{
  "eventType": "submission_created",
  "timestamp": "2026-02-07T15:30:00Z",
  "data": {
    "creatorCampaignId": "abc-123",
    "assetId": "asset-456",
    "version": 1,
    "assetUrl": "https://storage.dobbletap.com/video.mp4",
    "note": "Here's my submission!",
    "submittedAt": "2026-02-07T15:30:00Z",
    "submittedBy": "user-789"
  }
}
```

**You should respond**:
```json
HTTP 200 OK

{
  "id": "your-internal-id",
  "status": "received"
}
```

---

## Retry Logic (Important!)

If your endpoint fails or returns an error, **Dobbletap will retry automatically**:

- Attempt 1: Immediate
- Attempt 2: 1 second later
- Attempt 3: 5 seconds later
- Attempt 4: 30 seconds later
- Attempt 5: 2 minutes later
- Attempt 6: 10 minutes later

**After 6 failures, the webhook is marked as permanently failed.**

**What this means**:
- ✅ Implement idempotency - same event might arrive multiple times
- ✅ Return 200 OK if you've already processed the event
- ✅ Use `creatorCampaignId` + `eventType` + `timestamp` as unique key

---

## Implementation Complexity

**Estimated effort per endpoint**: 2-4 hours
**Total estimated effort**: 12-24 hours

**Minimum viable implementation**:
```typescript
// Example: Submission endpoint
app.post('/api/webhooks/submission', async (req, res) => {
  // 1. Verify bearer token
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (token !== process.env.DOBBLETAP_API_KEY) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  // 2. Validate payload
  const { eventType, timestamp, data } = req.body;
  if (!eventType || !timestamp || !data) {
    return res.status(400).json({ error: 'Invalid payload' });
  }

  // 3. Check for duplicate (idempotency)
  const exists = await db.webhookEvents.findOne({
    campaignId: data.creatorCampaignId,
    eventType: eventType,
    timestamp: timestamp
  });
  if (exists) {
    return res.status(200).json({ id: exists.id, status: 'already_processed' });
  }

  // 4. Store the webhook data
  const event = await db.webhookEvents.create({
    eventType: eventType,
    campaignId: data.creatorCampaignId,
    assetId: data.assetId,
    payload: req.body,
    receivedAt: new Date()
  });

  // 5. Process the event (async is fine)
  processSubmission(event).catch(err => console.error(err));

  // 6. Respond quickly
  return res.status(200).json({
    id: event.id,
    status: 'received'
  });
});
```

---

## Full Documentation

**Complete API Spec**: See `DTTRACKER_WEBHOOK_API_SPEC.md` for:
- All 6 endpoint specifications
- Complete field definitions
- Request/response examples
- Error handling guidelines
- Security recommendations (HMAC signatures)
- Testing instructions

---

## Timeline

**Question**: When can you have these endpoints ready?

**Our side**: Ready to start sending webhooks immediately once your endpoints return 200 OK.

**Recommendation**:
1. Start with **1-2 endpoints** (submission + status-change) for testing
2. Test end-to-end with real data
3. Implement remaining endpoints
4. Add HMAC signature verification (security)

---

## Testing Support

We can help test as you implement:

**After each endpoint is ready**, let us know and we'll:
1. Send test webhooks from Dobbletap
2. Verify you're receiving correct data
3. Help debug any issues
4. Confirm integration works end-to-end

---

## Next Steps

1. **Review** the full API spec (`DTTRACKER_WEBHOOK_API_SPEC.md`)
2. **Estimate** implementation timeline
3. **Let us know** when you can start + expected completion date
4. **Implement** endpoints (we recommend starting with submission + status-change)
5. **Test** with us once ready
6. **Deploy** to production

---

## Questions?

- Payload format unclear? See full spec examples
- Need different field names? Let's discuss (before you implement)
- Want to test in staging first? We can configure staging URLs
- Security questions? We can adjust HMAC implementation
- Timeline questions? Let's coordinate

---

## Contact

**For questions or to coordinate testing**:
- Check the full spec document first
- Reach out when endpoints are ready for testing
- We can provide test payloads for each endpoint

**Files Provided**:
1. `DTTRACKER_WEBHOOK_API_SPEC.md` - Full technical specification (300+ lines)
2. `DTTRACKER_IMPLEMENTATION_SUMMARY.md` - This executive summary
3. `test-dttracker-api.sh` - Our test script (shows what we're testing)

---

**Bottom Line**: Dobbletap is blocked waiting for these 6 endpoints. The sooner you can implement them, the sooner we can integrate and go live.
