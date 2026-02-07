-- Automated Verification Jobs System
-- Creates verification_jobs table and triggers to automatically queue verification
-- when contest entries or SM panel submissions are created/updated

-- ============================================================================
-- 1. VERIFICATION JOBS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS verification_jobs (
  job_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_type TEXT NOT NULL CHECK (job_type IN ('contest_entry', 'sm_panel')),
  entity_id UUID NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'running', 'completed', 'failed')),
  attempts INTEGER DEFAULT 0,
  max_attempts INTEGER DEFAULT 3,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  started_at TIMESTAMP WITH TIME ZONE,
  completed_at TIMESTAMP WITH TIME ZONE,
  error_message TEXT,
  metadata JSONB DEFAULT '{}'::jsonb
);

COMMENT ON TABLE verification_jobs IS 'Queue for automated verification jobs. Jobs are created by triggers and processed by verification worker.';
COMMENT ON COLUMN verification_jobs.job_type IS 'Type of verification: contest_entry (sound, brief, engagement) or sm_panel (task, screenshot)';
COMMENT ON COLUMN verification_jobs.entity_id IS 'ID of the entity to verify: contest_entries.id for contest_entry, creator_campaigns.id for sm_panel';
COMMENT ON COLUMN verification_jobs.status IS 'Job status: queued (waiting), running (in progress), completed (success), failed (gave up after max attempts)';
COMMENT ON COLUMN verification_jobs.attempts IS 'Number of verification attempts made';
COMMENT ON COLUMN verification_jobs.max_attempts IS 'Maximum number of attempts before marking as failed';
COMMENT ON COLUMN verification_jobs.metadata IS 'Additional job metadata (e.g., campaign_id, post_url, etc.)';

CREATE INDEX IF NOT EXISTS idx_verification_jobs_status ON verification_jobs(status, created_at) WHERE status IN ('queued', 'running');
CREATE INDEX IF NOT EXISTS idx_verification_jobs_type_entity ON verification_jobs(job_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_verification_jobs_created ON verification_jobs(created_at DESC);

-- ============================================================================
-- 2. TRIGGER FUNCTION: Queue Contest Entry Verification
-- ============================================================================

CREATE OR REPLACE FUNCTION queue_contest_entry_verification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only queue if verification_status is 'pending' (default)
  IF NEW.verification_status = 'pending' THEN
    INSERT INTO verification_jobs (
      job_type,
      entity_id,
      status,
      metadata
    ) VALUES (
      'contest_entry',
      NEW.id,
      'queued',
      jsonb_build_object(
        'campaign_id', NEW.campaign_id,
        'creator_id', NEW.creator_id,
        'post_url', NEW.post_url
      )
    )
    ON CONFLICT DO NOTHING; -- Prevent duplicate jobs
  END IF;
  
  RETURN NEW;
END;
$$;

-- ============================================================================
-- 3. TRIGGER FUNCTION: Queue SM Panel Verification
-- ============================================================================

CREATE OR REPLACE FUNCTION queue_sm_panel_verification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_campaign_type TEXT;
BEGIN
  -- Check if this is an SM panel campaign
  SELECT campaign_type INTO v_campaign_type
  FROM campaigns
  WHERE campaign_id = NEW.campaign_id;
  
  -- Only queue if it's an SM panel campaign and verification_status is 'pending' or NULL
  IF v_campaign_type = 'sm_panel' AND (NEW.sm_verification_status IS NULL OR NEW.sm_verification_status = 'pending') THEN
    INSERT INTO verification_jobs (
      job_type,
      entity_id,
      status,
      metadata
    ) VALUES (
      'sm_panel',
      NEW.id,
      'queued',
      jsonb_build_object(
        'campaign_id', NEW.campaign_id,
        'creator_id', NEW.creator_id,
        'proof_asset_url', NEW.proof_asset_url
      )
    )
    ON CONFLICT DO NOTHING; -- Prevent duplicate jobs
  END IF;
  
  RETURN NEW;
END;
$$;

-- ============================================================================
-- 4. TRIGGERS
-- ============================================================================

-- Trigger on contest_entries INSERT
DROP TRIGGER IF EXISTS trigger_queue_contest_entry_verification ON contest_entries;
CREATE TRIGGER trigger_queue_contest_entry_verification
  AFTER INSERT ON contest_entries
  FOR EACH ROW
  EXECUTE FUNCTION queue_contest_entry_verification();

-- Trigger on creator_campaigns INSERT/UPDATE (for SM panel)
DROP TRIGGER IF EXISTS trigger_queue_sm_panel_verification_insert ON creator_campaigns;
CREATE TRIGGER trigger_queue_sm_panel_verification_insert
  AFTER INSERT ON creator_campaigns
  FOR EACH ROW
  EXECUTE FUNCTION queue_sm_panel_verification();

DROP TRIGGER IF EXISTS trigger_queue_sm_panel_verification_update ON creator_campaigns;
CREATE TRIGGER trigger_queue_sm_panel_verification_update
  AFTER UPDATE ON creator_campaigns
  FOR EACH ROW
  WHEN (
    -- Only trigger if proof_asset_url was added or status changed to submitted/posted
    (OLD.proof_asset_url IS NULL AND NEW.proof_asset_url IS NOT NULL)
    OR (OLD.status <> NEW.status AND NEW.status IN ('submitted', 'posted'))
  )
  EXECUTE FUNCTION queue_sm_panel_verification();

-- ============================================================================
-- 5. RLS POLICIES
-- ============================================================================

ALTER TABLE verification_jobs ENABLE ROW LEVEL SECURITY;

-- Service role can manage all jobs
DROP POLICY IF EXISTS verification_jobs_service_role ON verification_jobs;
CREATE POLICY verification_jobs_service_role ON verification_jobs
  FOR ALL USING (auth.role() = 'service_role');

-- Admins can view jobs
DROP POLICY IF EXISTS verification_jobs_select_admin ON verification_jobs;
CREATE POLICY verification_jobs_select_admin ON verification_jobs
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles WHERE user_id = auth.uid() AND role = 'admin')
  );

-- ============================================================================
-- 6. HELPER FUNCTION: Cleanup Old Jobs
-- ============================================================================

CREATE OR REPLACE FUNCTION cleanup_old_verification_jobs()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deleted_count INTEGER := 0;
  v_rows INTEGER;
BEGIN
  -- Delete completed jobs older than 30 days
  DELETE FROM verification_jobs
  WHERE status = 'completed'
    AND completed_at < NOW() - INTERVAL '30 days';
  
  GET DIAGNOSTICS v_deleted_count = ROW_COUNT;
  
  -- Delete failed jobs older than 7 days
  DELETE FROM verification_jobs
  WHERE status = 'failed'
    AND completed_at < NOW() - INTERVAL '7 days';
  
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  v_deleted_count := v_deleted_count + v_rows;
  
  RETURN v_deleted_count;
END;
$$;

COMMENT ON FUNCTION cleanup_old_verification_jobs IS 'Cleans up old completed and failed verification jobs. Returns count of deleted jobs.';
