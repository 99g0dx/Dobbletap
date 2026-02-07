-- DTTracker–Dobble Tap Sync Migrations
-- Run this file in Supabase Dashboard → SQL Editor to apply all sync-related migrations.

-- ============================================================================
-- Migration 1: Sync Queue Table
-- ============================================================================

CREATE TABLE IF NOT EXISTS dobble_tap_sync_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Event classification
  event_type TEXT NOT NULL,           -- submission_created, status_changed, etc.
  entity_type TEXT NOT NULL,          -- submission, campaign, review_decision
  entity_id UUID NOT NULL,            -- ID of the related entity
  
  -- Payload data
  payload JSONB NOT NULL,             -- Full sync payload to send
  
  -- Retry tracking
  error_message TEXT,                 -- Last error message
  attempts INTEGER DEFAULT 0,         -- Number of attempts made
  max_attempts INTEGER DEFAULT 5,     -- Maximum retry attempts
  next_retry_at TIMESTAMP WITH TIME ZONE, -- When to retry next
  
  -- Status
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for efficient queue processing
CREATE INDEX IF NOT EXISTS idx_sync_queue_status_retry 
  ON dobble_tap_sync_queue(status, next_retry_at)
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_sync_queue_entity 
  ON dobble_tap_sync_queue(entity_type, entity_id);

CREATE INDEX IF NOT EXISTS idx_sync_queue_created 
  ON dobble_tap_sync_queue(created_at);

-- Trigger to update updated_at
CREATE OR REPLACE FUNCTION update_sync_queue_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_sync_queue_updated_at_trigger ON dobble_tap_sync_queue;
CREATE TRIGGER update_sync_queue_updated_at_trigger
  BEFORE UPDATE ON dobble_tap_sync_queue
  FOR EACH ROW EXECUTE FUNCTION update_sync_queue_updated_at();

-- RLS: Only service role can access sync queue
ALTER TABLE dobble_tap_sync_queue ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE dobble_tap_sync_queue IS 'Queue for failed DTTracker sync attempts. Processed by edge function cron.';

-- ============================================================================
-- Migration 2: Add Sync Tracking Fields
-- ============================================================================

-- Add sync fields to creator_campaigns
ALTER TABLE creator_campaigns 
  ADD COLUMN IF NOT EXISTS dttracker_id TEXT,
  ADD COLUMN IF NOT EXISTS last_synced_to_dttracker_at TIMESTAMP WITH TIME ZONE;

COMMENT ON COLUMN creator_campaigns.dttracker_id IS 'Corresponding ID in DTTracker for this campaign assignment.';
COMMENT ON COLUMN creator_campaigns.last_synced_to_dttracker_at IS 'Timestamp of last successful sync to DTTracker.';

-- Add sync fields to assets (content submissions)
ALTER TABLE assets
  ADD COLUMN IF NOT EXISTS dttracker_asset_id TEXT,
  ADD COLUMN IF NOT EXISTS synced_to_dttracker_at TIMESTAMP WITH TIME ZONE;

COMMENT ON COLUMN assets.dttracker_asset_id IS 'Corresponding submission ID in DTTracker.';
COMMENT ON COLUMN assets.synced_to_dttracker_at IS 'Timestamp when this asset was synced to DTTracker.';

-- Add sync fields to review_decisions
ALTER TABLE review_decisions
  ADD COLUMN IF NOT EXISTS dttracker_decision_id TEXT,
  ADD COLUMN IF NOT EXISTS synced_to_dttracker_at TIMESTAMP WITH TIME ZONE;

COMMENT ON COLUMN review_decisions.dttracker_decision_id IS 'Corresponding decision ID in DTTracker.';
COMMENT ON COLUMN review_decisions.synced_to_dttracker_at IS 'Timestamp when this decision was synced to DTTracker.';

-- Indexes for lookup by DTTracker ID
CREATE INDEX IF NOT EXISTS idx_creator_campaigns_dttracker 
  ON creator_campaigns(dttracker_id)
  WHERE dttracker_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_assets_dttracker 
  ON assets(dttracker_asset_id)
  WHERE dttracker_asset_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_review_decisions_dttracker 
  ON review_decisions(dttracker_decision_id)
  WHERE dttracker_decision_id IS NOT NULL;

-- ============================================================================
-- Done!
-- ============================================================================
SELECT 'DTTracker sync migrations applied successfully.' AS status;
