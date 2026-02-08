# Creator Requests - Next Steps for Completion

**Date**: 2026-02-08
**Status**: Backend Complete, Frontend & Integration Pending

---

## Current Status

✅ **Complete**:
- Database schema (`creator_requests` and `creator_request_items` tables)
- Webhook handler for `creator_request_created` events
- Edge function deployed and tested
- Documentation created

⏳ **Pending**:
- Schema enhancement for price quotes
- Frontend UI for creators
- Callback integration to DTTracker
- DTTracker callback endpoint

---

## Workflow Overview

```
Brand (DTTracker)
    ↓ creator_request_created webhook
Dobbletap (creates request)
    ↓ notify creator
Creator (views request)
    ↓ quotes price
Dobbletap (stores quote)
    ↓ callback with price quote
DTTracker (reviews quote)
    ↓ offer_sent webhook (if accepted)
Dobbletap (creates formal offer)
    ↓ notify creator
Creator (accepts offer & creates content)
```

---

## Phase 1: Schema Enhancement

### Apply Migration

Run this SQL in Supabase SQL Editor:

```sql
-- Add quoted_amount and response_message fields
ALTER TABLE creator_request_items
ADD COLUMN IF NOT EXISTS quoted_amount INTEGER,
ADD COLUMN IF NOT EXISTS response_message TEXT;

COMMENT ON COLUMN creator_request_items.quoted_amount IS 'Creator quoted price in Naira';
COMMENT ON COLUMN creator_request_items.response_message IS 'Optional message from creator to brand';
```

**File**: `scripts/apply-quote-fields-migration.sql`

**Status**: ⏳ Pending

---

## Phase 2: DTTracker Callback Endpoint ✅ COMPLETE

### Callback Details Provided by DTTracker

**1. Callback Endpoint URL**
```
POST https://ucbueapoexnxhttynfzy.supabase.co/functions/v1/creator-quote-callback
```

**2. Authentication Method**
```
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFldHdyb3dwbGxua3VjeXhvb2pwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg1MzA4MDEsImV4cCI6MjA4NDEwNjgwMX0.kQceGyBrsZr5OCo8zD0Xs4VvLNKH7YaDAdU9M7wmh9c
```
(Same as Dobbletap anon key - SYNC_API_KEY)

**3. Expected Payload**

```json
{
  "request_id": "dttracker-request-uuid",
  "creator_id": "dttracker-creator-uuid",
  "dobble_tap_creator_id": "dobbletap-creator-uuid",
  "status": "accepted",  // or "declined"
  "quoted_amount": 75000,  // in Naira (only if accepted)
  "response_message": "Optional message from creator",
  "responded_at": "2026-02-08T14:30:00Z"
}
```

**4. Response Format**

Success (200):
```json
{
  "success": true,
  "message": "Quote received successfully",
  "request_id": "uuid",
  "quote_status": "pending"
}
```

Error (400):
```json
{
  "error": "Missing required fields: request_id, status"
}
```

Error (404):
```json
{
  "error": "Creator request not found",
  "request_id": "uuid"
}
```

**5. What Happens After Callback**
- DTTracker updates `creator_requests` table with quote details
- Email sent to brand with quote information
- Brand can review in DTTracker UI
- Brand accepts → sends `offer_sent` webhook to Dobbletap
- Brand declines → no further action (could add notification later)

**Status**: ✅ **COMPLETE - ENDPOINT DEPLOYED AND READY**

---

## Phase 3: Dobbletap Frontend Development

### Components to Build

#### 1. Creator Request List Page
**Location**: `/creator-requests` or integrate into "My Work" page

**Features**:
- List all pending requests for logged-in creator
- Badge count for new/unread requests
- Filter by status (pending, accepted, declined)
- Sort by deadline, urgency, created date

**API Query**:
```typescript
const { data: requests } = await supabase
  .from('creator_requests')
  .select(`
    *,
    creator_request_items!inner(
      id,
      status,
      quoted_amount,
      response_message,
      responded_at
    )
  `)
  .eq('creator_request_items.creator_id', userId)
  .order('created_at', { ascending: false });
```

#### 2. Request Details Modal/Page

**Display Fields**:
- Campaign type
- Campaign brief
- Deliverables (as list)
- Posts per creator
- Usage rights
- Deadline (with countdown)
- Urgency indicator
- Contact person details

**Actions**:
- Accept with price quote button
- Decline button

#### 3. Accept with Price Quote Form

**Fields**:
- Price input (number, Naira)
  - Validation: > 0
  - Suggested pricing range (based on creator's history?)
- Optional message to brand (textarea)
- Checkbox: "I agree to the usage rights and deliverables"

**Submit Action**:
1. Validate inputs
2. Update `creator_request_items`:
   ```sql
   UPDATE creator_request_items
   SET status = 'accepted',
       quoted_amount = <price>,
       response_message = <message>,
       responded_at = NOW(),
       updated_at = NOW()
   WHERE id = <item_id>;
   ```
3. Call DTTracker callback endpoint
4. Show success message
5. Navigate back to request list

#### 4. Decline Form

**Fields**:
- Optional reason (textarea)

**Submit Action**:
1. Update `creator_request_items`:
   ```sql
   UPDATE creator_request_items
   SET status = 'declined',
       response_message = <reason>,
       responded_at = NOW(),
       updated_at = NOW()
   WHERE id = <item_id>;
   ```
2. Call DTTracker callback endpoint
3. Show confirmation
4. Navigate back

#### 5. Notifications

**Trigger**: New `creator_request_created` webhook received
**Action**:
- In-app notification
- Email notification (optional)
- Push notification (optional)

**Message**: "You have a new campaign request from [Brand]"

#### 6. Admin Panel Enhancements

**Metrics**:
- Total requests sent
- Acceptance rate
- Average quoted price
- Average time to respond
- Conversion rate (quote → offer)

**Views**:
- All creator requests (filterable)
- Request details with all creator responses
- Quote vs. final offer comparison

**Status**: ⏳ Pending development

---

## Phase 4: Backend Integration (Dobbletap)

### API Endpoint to Create

**Route**: `POST /api/creator-requests/:id/respond`

**Handler Logic**:
```typescript
async function handleCreatorResponse(requestItemId, response) {
  // 1. Validate user owns this request item
  const { data: item } = await supabase
    .from('creator_request_items')
    .select('*, creator_requests(*)')
    .eq('id', requestItemId)
    .eq('creator_id', userId)
    .single();

  if (!item) throw new Error('Not found');
  if (item.status !== 'pending') throw new Error('Already responded');

  // 2. Update database
  await supabase
    .from('creator_request_items')
    .update({
      status: response.status,
      quoted_amount: response.quoted_amount,
      response_message: response.message,
      responded_at: new Date().toISOString()
    })
    .eq('id', requestItemId);

  // 3. Get creator's DTTracker ID
  const { data: creator } = await supabase
    .from('creators')
    .select('dttracker_creator_id')
    .eq('creator_id', userId)
    .single();

  // 4. Call DTTracker callback
  const callbackPayload = {
    request_id: item.creator_requests.dttracker_request_id,
    creator_id: creator.dttracker_creator_id,
    dobble_tap_creator_id: userId,
    status: response.status,
    quoted_amount: response.quoted_amount,
    response_message: response.message,
    responded_at: new Date().toISOString()
  };

  const dtrackerResponse = await fetch(DTTRACKER_CALLBACK_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${DTTRACKER_API_KEY}`
    },
    body: JSON.stringify(callbackPayload)
  });

  if (!dtrackerResponse.ok) {
    // Log error but don't fail the request
    console.error('DTTracker callback failed:', await dtrackerResponse.text());
    // Consider: Queue for retry
  }

  return { success: true };
}
```

**Environment Variables Needed**:
- `DTTRACKER_CALLBACK_URL` = `https://ucbueapoexnxhttynfzy.supabase.co/functions/v1/creator-quote-callback`
- `DTTRACKER_API_KEY` = `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFldHdyb3dwbGxua3VjeXhvb2pwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg1MzA4MDEsImV4cCI6MjA4NDEwNjgwMX0.kQceGyBrsZr5OCo8zD0Xs4VvLNKH7YaDAdU9M7wmh9c` (Dobbletap anon key)

**Status**: ⏳ Pending development

---

## Phase 5: Testing End-to-End

### Test Scenario 1: Accept with Quote

1. **DTTracker** sends `creator_request_created` webhook
2. **Verify**: Request appears in Dobbletap database
3. **Creator** logs into Dobbletap
4. **Verify**: Request appears in UI
5. **Creator** clicks "Accept and Quote Price"
6. **Creator** enters ₦50,000 and message "I can deliver this by the deadline"
7. **Verify**: Database updated with status="accepted", quoted_amount=50000
8. **Verify**: DTTracker callback endpoint receives the quote
9. **DTTracker** reviews and accepts quote
10. **DTTracker** sends `offer_sent` webhook with amount=50000
11. **Verify**: Formal offer created in `creator_campaigns` table
12. **Creator** sees offer in "My Work" page

### Test Scenario 2: Decline

1. **DTTracker** sends `creator_request_created` webhook
2. **Creator** logs into Dobbletap
3. **Creator** clicks "Decline"
4. **Creator** enters reason "Schedule conflict"
5. **Verify**: Database updated with status="declined"
6. **Verify**: DTTracker callback endpoint receives the decline
7. **DTTracker** marks creator as declined

### Test Scenario 3: Multiple Creators

1. **DTTracker** sends `creator_request_created` with 3 creator_ids
2. **Verify**: 3 `creator_request_items` created
3. **Creator 1** accepts with ₦40,000 quote
4. **Creator 2** accepts with ₦60,000 quote
5. **Creator 3** declines
6. **Verify**: All callbacks sent to DTTracker
7. **DTTracker** accepts Creator 2's quote
8. **Verify**: Only Creator 2 receives `offer_sent` webhook

**Status**: ⏳ Pending Phase 1-4 completion

---

## Phase 6: Production Deployment

### Checklist

- [ ] Schema migration applied to production database
- [ ] DTTracker callback endpoint configured in environment variables
- [ ] Frontend deployed with creator request UI
- [ ] Email notifications configured
- [ ] Admin panel updated with new metrics
- [ ] Monitoring/logging set up for callbacks
- [ ] Documentation updated with final URLs
- [ ] User guide created for creators
- [ ] Brand guide created for DTTracker users

**Status**: ⏳ Pending

---

## Summary of Responsibilities

### Dobbletap Team

1. Apply schema migration (quoted_amount, response_message fields)
2. Build frontend UI components
3. Implement API endpoint for creator responses
4. Implement callback to DTTracker
5. Add notifications
6. Update admin panel
7. Testing

### DTTracker Team

1. ✅ Provide callback endpoint URL
2. ✅ Provide authentication credentials
3. ✅ Implement endpoint to receive creator quotes
4. ✅ Implement logic to accept/reject quotes
5. ✅ Implement quote review UI component
6. ✅ Set up email notifications for new quotes
7. ⏳ Send `offer_sent` webhook when quote accepted
8. ⏳ Update `synced_to_dobble_tap` field after webhook sent
9. ⏳ Testing (after Dobbletap implements creator UI)

---

## Timeline Estimate

| Phase | Estimated Time | Owner |
|-------|---------------|-------|
| 1. Schema Enhancement | 15 minutes | Dobbletap |
| 2. DTTracker Callback Endpoint | 1-2 days | DTTracker |
| 3. Frontend Development | 3-5 days | Dobbletap |
| 4. Backend Integration | 1-2 days | Dobbletap |
| 5. End-to-End Testing | 2-3 days | Both teams |
| 6. Production Deployment | 1 day | Both teams |

**Total**: ~1-2 weeks

---

## Questions to Resolve

### For DTTracker Team

1. What should be the callback endpoint URL?
2. What authentication method do you prefer?
3. How should we handle callback failures? Retry logic?
4. Should we send callbacks for "declined" status or only "accepted"?
5. What happens if you reject a creator's quote? Any notification needed?
6. Do you want to support counter-offers?

### For Dobbletap Team

1. Should quoted_amount be nullable or required when status is "accepted"?
2. Should we validate quoted_amount ranges (min/max)?
3. Email template needed for new request notifications?
4. Where should creator requests appear in the UI navigation?
5. Should we track quote history if creator changes their quote?

---

## Contact

**Dobbletap Development Team**: [contact info]
**DTTracker Integration Lead**: [contact info]

**Documentation**: `/docs/dttracker-integration/CREATOR_REQUESTS.md`

---

**Created**: 2026-02-08
**Status**: Planning Phase
**Next Review**: After DTTracker provides callback endpoint details
