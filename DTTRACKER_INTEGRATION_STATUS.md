# DTTracker Integration Status

## Sync status: live

DTTracker sync is **live**. In place today:

- **Outbound events:** Content submission, status changes, review decisions, post submissions, and Paystack campaign completion events sync to DTTracker (including contest entries and verification).
- **Creator sync:** Creator data is synced to DTTracker via `POST /sync/creator-sync` (one payload per social account; `follower_range` mapped to numeric). Triggered when creators save social accounts in Profile; admin can sync all or specific `creatorIds`.
- **Activation ID:** All outbound webhooks that reference an activation send DTTracker’s **activation id** (`campaigns.source_campaign_id`) as `creatorCampaignId`, not Dobbletap’s `creator_campaigns.id`. This applies to: `post_submitted` (public submit and `/sync/post-submitted`), `sync/submission`, `sync/status-change`, `sync/review-decision`, `campaign_completed` (Paystack withdrawal success/failure), and `verification_completed` (SM panel and contest).
- **Inbound webhook:** DTTracker can create campaigns, send offers, and cancel activations via `POST /webhooks/dttracker`.
- **Sync queue:** `dobble_tap_sync_queue` with retries; `POST /sync/process-queue` and `GET /sync/queue-status` (admin).
- **Cron:** GitHub Actions (or equivalent) calls `/sync/process-queue` on a schedule (e.g. every 5 minutes).

The rest of this document is for **reference and troubleshooting** (implementation details, monitoring, and historical checklist).

## Overview
This document outlines what's implemented and serves as a reference for the DTTracker integration.

## ✅ Already Implemented

### 1. Infrastructure
- ✅ `dobble_tap_sync_queue` table for retry queue
- ✅ `dobble-tap-sync.ts` shared utility with retry logic
- ✅ Sync fields on `creator_campaigns` (`dttracker_id`, `last_synced_to_dttracker_at`)
- ✅ Sync fields on `assets` (`dttracker_asset_id`, `synced_to_dttracker_at`)
- ✅ Sync fields on `review_decisions` (`dttracker_decision_id`, `synced_to_dttracker_at`)
- ✅ Environment variables: `DTTRACKER_API_URL`, `DTTRACKER_API_KEY`, `DTTRACKER_WEBHOOK_SECRET`

### 2. Outbound Sync Endpoints (Dobble Tap → DTTracker)
- ✅ `POST /sync/submission` - Content submission sync (sends `source_campaign_id` as `creatorCampaignId`)
- ✅ `POST /sync/status-change` - Status change sync (sends `source_campaign_id` as `creatorCampaignId`)
- ✅ `POST /sync/review-decision` - Review decision sync (sends `source_campaign_id` as `creatorCampaignId`)
- ✅ `POST /sync/post-submitted` - Post URL submission sync (sends `source_campaign_id` as `creatorCampaignId`)
- ✅ `POST /sync/creator-sync` - Creator data sync to DTTracker (body: `{ creatorIds?: string[] }`; admin can omit for “all” with limit)
- ✅ `POST /sync/process-queue` - Process sync queue
- ✅ `GET /sync/queue-status` - Queue status (admin)

### 3. Inbound Webhooks (DTTracker → Dobble Tap)
- ✅ `POST /webhooks/dttracker` - Webhook receiver
  - ✅ `campaign_created` - Creates campaign in Dobble Tap
  - ✅ `offer_sent` - Creates offer for creator
  - ✅ `activation_cancelled` - Cancels campaign assignment

### 4. Paystack Webhook Integration
- ✅ `transfer.success` - Syncs `campaign_completed` event to DTTracker
- ✅ `transfer.failed` - Syncs `campaign_completed` with failed status

## Implementation reference (previously missing, now implemented)

The following items were originally listed as missing; they are implemented and kept here for reference.

### 1. Contest Entry Sync (CRITICAL)

#### 1.1 Contest Entry Creation
**Current State**: Contest entries are created via `submit_contest_entry` RPC function, but NO sync to DTTracker.

**Missing**:
- Sync event when contest entry is created
- Need to add sync call in database trigger or RPC function

**Location**: `supabase/migrations/20260128000003_complete_contest_payout.sql` (submit_contest_entry function)

**Required Action**:
- Add trigger or modify RPC to sync `post_submitted` event to DTTracker when contest entry is created
- Include: `entryId`, `campaignId`, `creatorId`, `postUrl`, `note`

#### 1.2 Contest Entry Status Changes
**Current State**: Admin can update contest entry status (`selected`/`rejected`) via `ContestEntriesManager`, but NO sync.

**Missing**:
- Sync `status_changed` event when contest entry status changes
- Need to add sync call when status is updated

**Location**: `src/components/ContestEntriesManager.tsx` (handleUpdateStatus function)

**Required Action**:
- Call `/sync/status-change` endpoint after status update
- Include: `entryId`, `oldStatus`, `newStatus`, `campaignId`

#### 1.3 Contest Entry Verification Results
**Current State**: Verification results are stored but NOT synced to DTTracker.

**Missing**:
- Sync verification results to DTTracker
- New event type: `verification_completed` or extend `review_decision`

**Location**: `supabase/functions/make-server-8061e72e/index.ts` (verification worker)

**Required Action**:
- After verification completes, sync results to DTTracker
- Include: `entryId`, `verificationStatus`, `soundVerified`, `briefCompliance`, `engagementVerified`

### 2. SM Panel Sync (CRITICAL)

#### 2.1 SM Panel Verification Results
**Current State**: Verification results are stored but NOT synced to DTTracker.

**Missing**:
- Sync SM panel verification results to DTTracker

**Location**: `supabase/functions/make-server-8061e72e/index.ts` (verification worker)

**Required Action**:
- After SM panel verification completes, sync results
- Include: `submissionId`, `verificationStatus`, `taskCompletedVerified`, `screenshotVerified`, `authenticityScore`

### 3. Frontend Status Change Sync (CRITICAL)

#### 3.1 Accept/Decline Offer
**Current State**: `handleAcceptOffer` and `handleDeclineOffer` update database but DON'T sync to DTTracker.

**Missing**:
- Call `/sync/status-change` endpoint after accept/decline

**Location**: `src/App.tsx` (lines 1216-1242)

**Required Action**:
- After status update, call sync endpoint:
  ```typescript
  await fetch(`${ADMIN_FUNCTION_BASE}/sync/status-change`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      creatorCampaignId: selectedCampaign.id,
      oldStatus: selectedCampaign.status,
      newStatus: "accepted" or "cancelled",
    }),
  });
  ```

#### 3.2 Post Submission Sync
**Current State**: Post submission updates database but doesn't sync for contest entries.

**Missing**:
- Sync `post_submitted` event after contest entry creation
- Sync `post_submitted` event after regular post submission (currently only manual trigger exists)

**Location**: 
- `src/components/CampaignDetail.tsx` (handleSubmitContestEntry)
- `src/components/PostSubmission.tsx` (handleSubmit)

**Required Action**:
- Call `/sync/post-submitted` endpoint after post submission
- Include: `creatorCampaignId` or `entryId`, `postUrl`

### 4. Database Triggers for Auto-Sync

#### 4.1 Contest Entry Status Change Trigger
**Missing**: Database trigger to auto-sync when contest entry status changes.

**Required Action**:
- Create trigger on `contest_entries` UPDATE
- Queue sync job when `status` changes
- Or call sync endpoint directly from trigger (via edge function)

#### 4.2 Creator Campaign Status Change Trigger
**Missing**: Database trigger to auto-sync when `creator_campaigns.status` changes.

**Required Action**:
- Create trigger on `creator_campaigns` UPDATE
- Queue sync job when `status` changes (accept, decline, submit, complete, etc.)

### 5. Verification Sync Events

#### 5.1 New Event Type Needed
**Missing**: `verification_completed` event type in sync system.

**Current Event Types**:
- `submission_created`
- `submission_updated`
- `status_changed`
- `review_decision`
- `post_submitted`
- `campaign_completed`

**Required Action**:
- Add `verification_completed` to `SyncEventType` in `dobble-tap-sync.ts`
- Add endpoint mapping in `getEndpointForEventType`
- Sync verification results for both contest entries and SM panel submissions

### 6. Contest Entry Post URL Sync

#### 6.1 Contest Entry Post Submission
**Current State**: Contest entries store `post_url` but don't sync to DTTracker.

**Missing**:
- Sync post URL when contest entry is created/updated

**Location**: `supabase/migrations/20260128000003_complete_contest_payout.sql`

**Required Action**:
- Add sync call in `submit_contest_entry` function or trigger
- Use `post_submitted` event type

### 7. Sync Queue Processing Cron

#### 7.1 Cron Job Setup
**Current State**: Sync queue processing endpoint exists but cron job may not be configured.

**Missing**:
- Cron job to call `/sync/process-queue` periodically (every 5-10 minutes)

**Location**: `supabase/functions/make-server-8061e72e/index.ts` (line 2941)

**Required Action**:
- Set up Supabase cron or external scheduler
- Call `/api/internal/cron/process-sync-queue` with `CRON_SECRET`

## Summary (implementation reference)

All items below are implemented:

- **High:** Contest entry creation sync, Accept/Decline sync, contest entry status change sync, post submission sync, verification results sync
- **Medium:** Database triggers for auto-sync, `verification_completed` event type, sync queue cron
- **Low:** SM panel submission sync, error handling improvements

## Monitoring and troubleshooting

- **Routine checks:** Use [scripts/monitor-sync-queue.md](scripts/monitor-sync-queue.md) for:
  - Edge Function logs (Supabase Dashboard → Edge Functions → `make-server-8061e72e` → Logs; look for `[sync]`, errors, 4xx/5xx from DTTracker)
  - Queue health: `GET /sync/queue-status` (admin auth) or SQL on `dobble_tap_sync_queue` (counts by status, recent failed rows)
- **When there are failures:** Check Edge Function logs and `error_message` on failed queue rows; verify secrets (e.g. `DTTRACKER_API_URL`, `DTTRACKER_API_KEY`) and DTTracker connectivity; retry via `POST /sync/process-queue` (cron or manual).
- **Detailed troubleshooting:** [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) (secrets, cron, triggers, sync queue SQL).

## Go-live checklist (current state)

- [x] Contest entry and submission sync (trigger + RPC/frontend)
- [x] Accept/Decline and status change sync (frontend + triggers)
- [x] Post submission sync (contest and regular)
- [x] Verification results sync and `verification_completed` event type
- [x] Database triggers for auto-sync
- [x] Sync queue and retry logic
- [x] Cron configured (e.g. GitHub Actions calling `/sync/process-queue`)
- [x] Monitoring doc and cron failure alert (job fails on non-200)

## Testing Requirements

1. Test contest entry creation syncs to DTTracker
2. Test accept/decline syncs status change
3. Test post submission syncs for contest entries
4. Test post submission syncs for regular campaigns
5. Test verification results sync
6. Test sync queue retry mechanism
7. Test webhook receiver (DTTracker → Dobble Tap)
8. Test error handling and fallbacks
9. **Creator sync:** Call `POST /sync/creator-sync` with `{ "creatorIds": ["<creator-uuid>"] }` (Bearer token); verify in DTTracker that creators appear (e.g. `SELECT ... FROM creators WHERE dobble_tap_creator_id IS NOT NULL`). See `scripts/test-sync-endpoints.sh` for a creator-sync test.
