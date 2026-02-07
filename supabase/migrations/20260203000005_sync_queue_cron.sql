-- Sync queue cron job setup
-- Processes pending sync queue items periodically

-- Check if pg_cron extension is available
-- Note: pg_cron may not be available on all Supabase plans
-- If unavailable, use external cron service (see comments below)

-- Enable pg_cron extension (if available)
-- CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Create function to process sync queue via HTTP call to edge function
-- This uses pg_net extension to make HTTP requests
CREATE OR REPLACE FUNCTION process_sync_queue_cron()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_function_url TEXT;
  v_cron_secret TEXT;
  v_response RECORD;
BEGIN
  -- Get edge function URL from environment or use default
  -- In Supabase, edge functions are accessible at:
  -- https://<project-ref>.supabase.co/functions/v1/<function-name>
  -- We'll use a placeholder that should be replaced with actual URL
  v_function_url := current_setting('app.sync_queue_function_url', true);
  
  -- If not set, try to construct from SUPABASE_URL (if available)
  IF v_function_url IS NULL OR v_function_url = '' THEN
    -- Fallback: use a relative path that Supabase will resolve
    v_function_url := '/functions/v1/make-server-8061e72e/sync/process-queue';
  END IF;

  -- Get CRON_SECRET from environment
  v_cron_secret := current_setting('app.cron_secret', true);

  -- Use pg_net to call edge function (if extension available)
  -- Note: This requires pg_net extension to be enabled
  BEGIN
    SELECT * INTO v_response
    FROM net.http_post(
      url := v_function_url,
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-cron-secret', COALESCE(v_cron_secret, '')
      ),
      body := '{}'::jsonb
    );
    
    -- Log result (optional)
    RAISE NOTICE 'Sync queue processed: status %', v_response.status_code;
  EXCEPTION
    WHEN OTHERS THEN
      -- If pg_net is not available, log error but don't fail
      RAISE WARNING 'pg_net not available or error calling sync queue: %', SQLERRM;
  END;
END;
$$;

COMMENT ON FUNCTION process_sync_queue_cron() IS 'Processes sync queue by calling edge function endpoint. Requires pg_net extension.';

-- Schedule cron job (if pg_cron is available)
-- Uncomment and adjust schedule as needed
-- SELECT cron.schedule(
--   'process-sync-queue',
--   '*/5 * * * *', -- Every 5 minutes
--   $$SELECT process_sync_queue_cron()$$
-- );

-- Alternative: Use Supabase Dashboard to set up cron job
-- 1. Go to Database → Cron Jobs in Supabase Dashboard
-- 2. Create new cron job with:
--    - Schedule: */5 * * * * (every 5 minutes)
--    - SQL: SELECT process_sync_queue_cron();
--    - Or directly call: SELECT net.http_post(...) with your edge function URL

-- External cron setup instructions:
-- If pg_cron is not available, use an external cron service:
-- 
-- Option 1: GitHub Actions (free)
-- Create .github/workflows/sync-queue.yml:
--   name: Process Sync Queue
--   on:
--     schedule:
--       - cron: '*/5 * * * *'  # Every 5 minutes
--   jobs:
--     process:
--       runs-on: ubuntu-latest
--       steps:
--         - name: Call sync queue endpoint
--           run: |
--             curl -X POST \
--               -H "x-cron-secret: ${{ secrets.CRON_SECRET }}" \
--               https://<project-ref>.supabase.co/functions/v1/make-server-8061e72e/sync/process-queue
--
-- Option 2: External cron service (cron-job.org, EasyCron, etc.)
-- Set up HTTP POST request to:
--   URL: https://<project-ref>.supabase.co/functions/v1/make-server-8061e72e/sync/process-queue
--   Headers: x-cron-secret: <your-secret>
--   Schedule: Every 5-10 minutes

-- Note: The edge function endpoint /sync/process-queue already exists and handles
-- authentication via CRON_SECRET header or admin user verification.
