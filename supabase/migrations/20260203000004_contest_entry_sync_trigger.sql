-- Contest entry sync trigger: queues sync job when contest entry is created
-- This ensures contest entry submissions are automatically synced to DTTracker

-- Function to queue contest entry sync
CREATE OR REPLACE FUNCTION queue_contest_entry_sync()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Queue sync job for contest entry submission
  INSERT INTO dobble_tap_sync_queue (
    event_type,
    entity_type,
    entity_id,
    payload,
    status,
    attempts,
    max_attempts,
    next_retry_at
  ) VALUES (
    'post_submitted',
    'contest_entry',
    NEW.id,
    jsonb_build_object(
      'eventType', 'post_submitted',
      'timestamp', NOW(),
      'data', jsonb_build_object(
        'entryId', NEW.id,
        'campaignId', NEW.campaign_id,
        'creatorId', NEW.creator_id,
        'postUrl', NEW.post_url,
        'note', NEW.note,
        'status', NEW.status
      )
    ),
    'pending',
    0,
    5,
    NOW()
  )
  ON CONFLICT DO NOTHING; -- Prevent duplicate queue entries
  
  RETURN NEW;
END;
$$;

-- Create trigger on contest_entries INSERT
DROP TRIGGER IF EXISTS trigger_queue_contest_entry_sync ON contest_entries;
CREATE TRIGGER trigger_queue_contest_entry_sync
  AFTER INSERT ON contest_entries
  FOR EACH ROW
  EXECUTE FUNCTION queue_contest_entry_sync();

COMMENT ON FUNCTION queue_contest_entry_sync() IS 'Queues a sync job to DTTracker when a contest entry is created';
COMMENT ON TRIGGER trigger_queue_contest_entry_sync ON contest_entries IS 'Automatically queues sync job for new contest entries';
