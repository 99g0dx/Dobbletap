-- Sync queue for DTTracker–Dobble Tap integration.
-- Stores failed sync attempts for retry with exponential backoff.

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

-- No user-facing policies - only service role access
COMMENT ON TABLE dobble_tap_sync_queue IS 'Queue for failed DTTracker sync attempts. Processed by edge function cron.';
