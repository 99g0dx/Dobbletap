-- Check sync queue status
-- Run this in Supabase SQL Editor or via psql

-- 1. Check if table exists
SELECT EXISTS (
  SELECT FROM information_schema.tables
  WHERE table_schema = 'public'
  AND table_name = 'dobble_tap_sync_queue'
) AS table_exists;

-- 2. Count by status
SELECT
  status,
  COUNT(*) as count,
  MIN(created_at) as oldest,
  MAX(created_at) as newest
FROM dobble_tap_sync_queue
GROUP BY status
ORDER BY status;

-- 3. Recent failed items
SELECT
  id,
  event_type,
  entity_type,
  attempts,
  error_message,
  created_at,
  next_retry_at
FROM dobble_tap_sync_queue
WHERE status IN ('failed', 'pending')
ORDER BY created_at DESC
LIMIT 10;

-- 4. Success rate (last 24 hours)
SELECT
  COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed,
  COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed,
  COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending,
  COUNT(*) as total,
  ROUND(100.0 * COUNT(CASE WHEN status = 'completed' THEN 1 END) / NULLIF(COUNT(*), 0), 2) as success_rate_percent
FROM dobble_tap_sync_queue
WHERE created_at > NOW() - INTERVAL '24 hours';
