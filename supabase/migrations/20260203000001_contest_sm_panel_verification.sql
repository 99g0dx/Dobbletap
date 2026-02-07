-- Contest and SM Panel Verification System
-- Adds verification fields to contest_entries and creator_campaigns tables
-- Creates detailed verification results tables for audit trail
-- Enables tracking of sound usage, brief compliance, engagement quality for contests
-- Enables tracking of task completion and screenshot verification for SM panel

-- ============================================================================
-- 1. CONTEST ENTRIES VERIFICATION FIELDS
-- ============================================================================

ALTER TABLE contest_entries
  ADD COLUMN IF NOT EXISTS verification_status TEXT DEFAULT 'pending'
    CHECK (verification_status IN ('pending', 'auto_verified', 'needs_review', 'approved', 'rejected')),
  ADD COLUMN IF NOT EXISTS sound_verified BOOLEAN DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS sound_verification_method TEXT
    CHECK (sound_verification_method IS NULL OR sound_verification_method IN ('api', 'manual', 'not_required', 'failed')),
  ADD COLUMN IF NOT EXISTS brief_compliance_status TEXT DEFAULT 'pending'
    CHECK (brief_compliance_status IN ('pending', 'compliant', 'non_compliant', 'needs_review')),
  ADD COLUMN IF NOT EXISTS engagement_verified BOOLEAN DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS engagement_verification_method TEXT
    CHECK (engagement_verification_method IS NULL OR engagement_verification_method IN ('scraped', 'manual', 'failed')),
  ADD COLUMN IF NOT EXISTS admin_reviewed_at TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS admin_reviewer_id UUID REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS admin_review_notes TEXT,
  ADD COLUMN IF NOT EXISTS verification_attempts INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_verified_at TIMESTAMP WITH TIME ZONE;

COMMENT ON COLUMN contest_entries.verification_status IS 'Overall verification status: pending (not yet verified), auto_verified (automated checks passed), needs_review (requires admin review), approved (admin approved), rejected (admin rejected)';
COMMENT ON COLUMN contest_entries.sound_verified IS 'Whether required sound was detected in the post. NULL if not checked yet or sound not required.';
COMMENT ON COLUMN contest_entries.sound_verification_method IS 'Method used to verify sound: api (platform API), manual (admin manual check), not_required (campaign does not require sound), failed (verification failed)';
COMMENT ON COLUMN contest_entries.brief_compliance_status IS 'Brief compliance check result: pending (not checked), compliant (follows brief), non_compliant (violates brief), needs_review (requires admin judgment)';
COMMENT ON COLUMN contest_entries.engagement_verified IS 'Whether engagement metrics were verified as authentic. NULL if not checked yet.';
COMMENT ON COLUMN contest_entries.engagement_verification_method IS 'Method used to verify engagement: scraped (via post scraping), manual (admin verification), failed (verification failed)';
COMMENT ON COLUMN contest_entries.admin_reviewed_at IS 'Timestamp when admin reviewed this entry. NULL if not reviewed yet.';
COMMENT ON COLUMN contest_entries.admin_reviewer_id IS 'UUID of admin user who reviewed this entry. References auth.users.';
COMMENT ON COLUMN contest_entries.admin_review_notes IS 'Admin review comments and feedback.';
COMMENT ON COLUMN contest_entries.verification_attempts IS 'Count of verification attempts (incremented on each automated or manual verification attempt).';
COMMENT ON COLUMN contest_entries.last_verified_at IS 'Timestamp of last verification attempt (automated or manual).';

-- ============================================================================
-- 2. CONTEST ENTRY VERIFICATION RESULTS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS contest_entry_verification_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contest_entry_id UUID NOT NULL REFERENCES contest_entries(id) ON DELETE CASCADE,
  verification_type TEXT NOT NULL CHECK (verification_type IN ('sound', 'brief', 'engagement', 'admin_review')),
  verification_method TEXT NOT NULL CHECK (verification_method IN ('api', 'scraping', 'ai_analysis', 'manual', 'admin')),
  status TEXT NOT NULL CHECK (status IN ('pass', 'fail', 'warning', 'pending')),
  confidence_score NUMERIC(5, 2) CHECK (confidence_score >= 0 AND confidence_score <= 100),
  details_json JSONB,
  evidence_url TEXT,
  verified_by UUID REFERENCES auth.users(id),
  verified_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

COMMENT ON TABLE contest_entry_verification_results IS 'Detailed verification results for contest entries. Stores audit trail of all verification attempts.';
COMMENT ON COLUMN contest_entry_verification_results.verification_type IS 'Type of verification: sound (sound usage check), brief (brief compliance), engagement (engagement authenticity), admin_review (admin review decision)';
COMMENT ON COLUMN contest_entry_verification_results.verification_method IS 'Method used: api (platform API), scraping (post scraping), ai_analysis (AI/ML analysis), manual (manual check), admin (admin review)';
COMMENT ON COLUMN contest_entry_verification_results.status IS 'Result: pass (verification passed), fail (verification failed), warning (potential issue), pending (verification in progress)';
COMMENT ON COLUMN contest_entry_verification_results.confidence_score IS 'Confidence level (0-100) of the verification result. Higher = more confident.';
COMMENT ON COLUMN contest_entry_verification_results.details_json IS 'Detailed verification results. For sound: {sound_id, sound_name, match_score, detected_at}. For brief: {compliance_score, violations: [], compliance_items: []}. For engagement: {views_verified, likes_verified, comments_verified, authenticity_score}';
COMMENT ON COLUMN contest_entry_verification_results.evidence_url IS 'URL to evidence (screenshot, API response, analysis report, etc.)';
COMMENT ON COLUMN contest_entry_verification_results.verified_by IS 'UUID of user who performed verification. NULL for automated verifications.';
COMMENT ON COLUMN contest_entry_verification_results.verified_at IS 'Timestamp when verification was performed.';

CREATE INDEX IF NOT EXISTS idx_contest_entry_verification_results_entry ON contest_entry_verification_results(contest_entry_id);
CREATE INDEX IF NOT EXISTS idx_contest_entry_verification_results_type ON contest_entry_verification_results(verification_type, status);
CREATE INDEX IF NOT EXISTS idx_contest_entry_verification_results_created ON contest_entry_verification_results(created_at DESC);

-- ============================================================================
-- 3. SM PANEL VERIFICATION FIELDS (creator_campaigns table)
-- ============================================================================

ALTER TABLE creator_campaigns
  ADD COLUMN IF NOT EXISTS sm_verification_status TEXT DEFAULT NULL
    CHECK (sm_verification_status IS NULL OR sm_verification_status IN ('pending', 'verified', 'rejected', 'needs_review')),
  ADD COLUMN IF NOT EXISTS task_completed_verified BOOLEAN DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS task_verification_method TEXT
    CHECK (task_verification_method IS NULL OR task_verification_method IN ('api', 'screenshot', 'manual', 'failed')),
  ADD COLUMN IF NOT EXISTS screenshot_verified BOOLEAN DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS screenshot_authenticity_score NUMERIC(5, 2)
    CHECK (screenshot_authenticity_score IS NULL OR (screenshot_authenticity_score >= 0 AND screenshot_authenticity_score <= 100)),
  ADD COLUMN IF NOT EXISTS screenshot_verification_method TEXT
    CHECK (screenshot_verification_method IS NULL OR screenshot_verification_method IN ('image_analysis', 'metadata_check', 'manual', 'failed')),
  ADD COLUMN IF NOT EXISTS admin_reviewed_at TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS admin_reviewer_id UUID REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS admin_review_notes TEXT,
  ADD COLUMN IF NOT EXISTS verification_attempts INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_verified_at TIMESTAMP WITH TIME ZONE;

COMMENT ON COLUMN creator_campaigns.sm_verification_status IS 'SM panel verification status. Only applies when campaigns.campaign_type = sm_panel. Values: pending (not verified), verified (all checks passed), rejected (failed verification), needs_review (requires admin review)';
COMMENT ON COLUMN creator_campaigns.task_completed_verified IS 'Whether task completion was verified. NULL if not checked yet. Only applies to SM panel campaigns.';
COMMENT ON COLUMN creator_campaigns.task_verification_method IS 'Method used to verify task completion: api (platform API), screenshot (screenshot verification), manual (admin manual check), failed (verification failed)';
COMMENT ON COLUMN creator_campaigns.screenshot_verified IS 'Whether screenshot authenticity was verified. NULL if not checked yet or no screenshot submitted.';
COMMENT ON COLUMN creator_campaigns.screenshot_authenticity_score IS 'Authenticity confidence score (0-100). Higher = more likely authentic. NULL if not analyzed yet.';
COMMENT ON COLUMN creator_campaigns.screenshot_verification_method IS 'Method used to verify screenshot: image_analysis (image analysis), metadata_check (metadata validation), manual (admin review), failed (verification failed)';
COMMENT ON COLUMN creator_campaigns.admin_reviewed_at IS 'Timestamp when admin reviewed this SM panel submission. NULL if not reviewed yet.';
COMMENT ON COLUMN creator_campaigns.admin_reviewer_id IS 'UUID of admin user who reviewed this submission. References auth.users.';
COMMENT ON COLUMN creator_campaigns.admin_review_notes IS 'Admin review comments and feedback.';
COMMENT ON COLUMN creator_campaigns.verification_attempts IS 'Count of verification attempts for SM panel tasks.';
COMMENT ON COLUMN creator_campaigns.last_verified_at IS 'Timestamp of last verification attempt for SM panel tasks.';

-- ============================================================================
-- 4. SM PANEL VERIFICATION RESULTS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS sm_panel_verification_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_campaign_id UUID NOT NULL REFERENCES creator_campaigns(id) ON DELETE CASCADE,
  verification_type TEXT NOT NULL CHECK (verification_type IN ('task_completion', 'screenshot_authenticity', 'admin_review')),
  verification_method TEXT NOT NULL CHECK (verification_method IN ('api', 'image_analysis', 'metadata_check', 'pattern_detection', 'manual', 'admin')),
  status TEXT NOT NULL CHECK (status IN ('pass', 'fail', 'warning', 'pending', 'suspicious')),
  confidence_score NUMERIC(5, 2) CHECK (confidence_score >= 0 AND confidence_score <= 100),
  details_json JSONB,
  evidence_url TEXT,
  screenshot_url TEXT,
  verified_by UUID REFERENCES auth.users(id),
  verified_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

COMMENT ON TABLE sm_panel_verification_results IS 'Detailed verification results for SM panel submissions. Stores audit trail of all verification attempts.';
COMMENT ON COLUMN sm_panel_verification_results.verification_type IS 'Type of verification: task_completion (task completion check), screenshot_authenticity (screenshot verification), admin_review (admin review decision)';
COMMENT ON COLUMN sm_panel_verification_results.verification_method IS 'Method used: api (platform API), image_analysis (image analysis), metadata_check (metadata validation), pattern_detection (duplicate detection), manual (manual check), admin (admin review)';
COMMENT ON COLUMN sm_panel_verification_results.status IS 'Result: pass (verification passed), fail (verification failed), warning (potential issue), pending (verification in progress), suspicious (flagged for review)';
COMMENT ON COLUMN sm_panel_verification_results.confidence_score IS 'Confidence level (0-100) of the verification result.';
COMMENT ON COLUMN sm_panel_verification_results.details_json IS 'Detailed verification results. For task_completion: {task_type, platform, completion_timestamp, api_response}. For screenshot: {authenticity_score, metadata_check: {}, duplicate_detection: {}, tampering_indicators: []}';
COMMENT ON COLUMN sm_panel_verification_results.evidence_url IS 'URL to evidence (analysis report, API response, etc.)';
COMMENT ON COLUMN sm_panel_verification_results.screenshot_url IS 'URL to submitted screenshot (if applicable)';
COMMENT ON COLUMN sm_panel_verification_results.verified_by IS 'UUID of user who performed verification. NULL for automated verifications.';
COMMENT ON COLUMN sm_panel_verification_results.verified_at IS 'Timestamp when verification was performed.';

CREATE INDEX IF NOT EXISTS idx_sm_panel_verification_results_campaign ON sm_panel_verification_results(creator_campaign_id);
CREATE INDEX IF NOT EXISTS idx_sm_panel_verification_results_type ON sm_panel_verification_results(verification_type, status);
CREATE INDEX IF NOT EXISTS idx_sm_panel_verification_results_status ON sm_panel_verification_results(status) WHERE status IN ('suspicious', 'fail');
CREATE INDEX IF NOT EXISTS idx_sm_panel_verification_results_created ON sm_panel_verification_results(created_at DESC);

-- ============================================================================
-- 5. PERFORMANCE INDEXES
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_contest_entries_verification_status ON contest_entries(verification_status);
CREATE INDEX IF NOT EXISTS idx_contest_entries_sound_verified ON contest_entries(sound_verified) WHERE sound_verified IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_contest_entries_brief_compliance ON contest_entries(brief_compliance_status);
CREATE INDEX IF NOT EXISTS idx_contest_entries_needs_review ON contest_entries(verification_status) WHERE verification_status = 'needs_review';

CREATE INDEX IF NOT EXISTS idx_creator_campaigns_sm_verification ON creator_campaigns(sm_verification_status) WHERE sm_verification_status IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_creator_campaigns_screenshot_verified ON creator_campaigns(screenshot_verified) WHERE screenshot_verified IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_creator_campaigns_sm_needs_review ON creator_campaigns(sm_verification_status) WHERE sm_verification_status = 'needs_review';

-- ============================================================================
-- 6. ROW LEVEL SECURITY POLICIES
-- ============================================================================

ALTER TABLE contest_entry_verification_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE sm_panel_verification_results ENABLE ROW LEVEL SECURITY;

-- Helper function to check if user is admin
CREATE OR REPLACE FUNCTION is_admin_user(user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email TEXT;
  v_role TEXT;
BEGIN
  -- Check role in profiles table
  SELECT role INTO v_role FROM profiles WHERE user_id = is_admin_user.user_id;
  IF v_role = 'admin' THEN
    RETURN TRUE;
  END IF;
  
  -- Check email against ADMIN_EMAIL (fallback for edge functions)
  -- Note: This requires ADMIN_EMAIL to be set in edge function environment
  -- For RLS policies, we'll rely on role check primarily
  RETURN FALSE;
END;
$$;

-- Contest entry verification results: Creators can view their own
DROP POLICY IF EXISTS contest_entry_verification_results_select_own ON contest_entry_verification_results;
CREATE POLICY contest_entry_verification_results_select_own ON contest_entry_verification_results
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM contest_entries ce
      WHERE ce.id = contest_entry_verification_results.contest_entry_id
      AND ce.creator_id = auth.uid()
    )
  );

-- Contest entry verification results: Admins can view all
DROP POLICY IF EXISTS contest_entry_verification_results_select_admin ON contest_entry_verification_results;
CREATE POLICY contest_entry_verification_results_select_admin ON contest_entry_verification_results
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles WHERE user_id = auth.uid() AND role = 'admin')
  );

-- Contest entry verification results: Admins can insert/update
DROP POLICY IF EXISTS contest_entry_verification_results_insert_admin ON contest_entry_verification_results;
CREATE POLICY contest_entry_verification_results_insert_admin ON contest_entry_verification_results
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM profiles WHERE user_id = auth.uid() AND role = 'admin')
  );

DROP POLICY IF EXISTS contest_entry_verification_results_update_admin ON contest_entry_verification_results;
CREATE POLICY contest_entry_verification_results_update_admin ON contest_entry_verification_results
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM profiles WHERE user_id = auth.uid() AND role = 'admin')
  );

-- SM panel verification results: Creators can view their own
DROP POLICY IF EXISTS sm_panel_verification_results_select_own ON sm_panel_verification_results;
CREATE POLICY sm_panel_verification_results_select_own ON sm_panel_verification_results
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM creator_campaigns cc
      WHERE cc.id = sm_panel_verification_results.creator_campaign_id
      AND cc.creator_id = auth.uid()
    )
  );

-- SM panel verification results: Admins can view all
DROP POLICY IF EXISTS sm_panel_verification_results_select_admin ON sm_panel_verification_results;
CREATE POLICY sm_panel_verification_results_select_admin ON sm_panel_verification_results
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles WHERE user_id = auth.uid() AND role = 'admin')
  );

-- SM panel verification results: Admins can insert/update
DROP POLICY IF EXISTS sm_panel_verification_results_insert_admin ON sm_panel_verification_results;
CREATE POLICY sm_panel_verification_results_insert_admin ON sm_panel_verification_results
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM profiles WHERE user_id = auth.uid() AND role = 'admin')
  );

DROP POLICY IF EXISTS sm_panel_verification_results_update_admin ON sm_panel_verification_results;
CREATE POLICY sm_panel_verification_results_update_admin ON sm_panel_verification_results
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM profiles WHERE user_id = auth.uid() AND role = 'admin')
  );

-- SELECT contest_entries: Allow admins to read all entries for review
DROP POLICY IF EXISTS contest_entries_select_admin ON contest_entries;
CREATE POLICY contest_entries_select_admin ON contest_entries
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles WHERE user_id = auth.uid() AND role = 'admin')
  );

-- Update contest_entries: Allow admins to update verification fields
DROP POLICY IF EXISTS contest_entries_update_verification_admin ON contest_entries;
CREATE POLICY contest_entries_update_verification_admin ON contest_entries
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM profiles WHERE user_id = auth.uid() AND role = 'admin')
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM profiles WHERE user_id = auth.uid() AND role = 'admin')
  );

-- SELECT creator_campaigns: Allow admins to read all submissions for review
DROP POLICY IF EXISTS creator_campaigns_select_admin ON creator_campaigns;
CREATE POLICY creator_campaigns_select_admin ON creator_campaigns
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles WHERE user_id = auth.uid() AND role = 'admin')
  );

-- Update creator_campaigns: Allow admins to update SM verification fields
DROP POLICY IF EXISTS creator_campaigns_update_sm_verification_admin ON creator_campaigns;
CREATE POLICY creator_campaigns_update_sm_verification_admin ON creator_campaigns
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM profiles WHERE user_id = auth.uid() AND role = 'admin')
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM profiles WHERE user_id = auth.uid() AND role = 'admin')
  );

-- ============================================================================
-- 7. HELPER FUNCTIONS
-- ============================================================================

-- Get contest entry verification summary
CREATE OR REPLACE FUNCTION get_contest_entry_verification_summary(p_entry_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_entry RECORD;
  v_result JSONB;
BEGIN
  SELECT 
    verification_status,
    sound_verified,
    sound_verification_method,
    brief_compliance_status,
    engagement_verified,
    engagement_verification_method,
    admin_reviewed_at,
    verification_attempts,
    last_verified_at
  INTO v_entry
  FROM contest_entries
  WHERE id = p_entry_id;
  
  IF v_entry IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Entry not found');
  END IF;
  
  v_result := jsonb_build_object(
    'verification_status', v_entry.verification_status,
    'sound_verified', v_entry.sound_verified,
    'sound_verification_method', v_entry.sound_verification_method,
    'brief_compliance_status', v_entry.brief_compliance_status,
    'engagement_verified', v_entry.engagement_verified,
    'engagement_verification_method', v_entry.engagement_verification_method,
    'admin_reviewed_at', v_entry.admin_reviewed_at,
    'verification_attempts', v_entry.verification_attempts,
    'last_verified_at', v_entry.last_verified_at
  );
  
  RETURN jsonb_build_object('ok', true, 'summary', v_result);
END;
$$;

-- Get SM panel verification summary
CREATE OR REPLACE FUNCTION get_sm_panel_verification_summary(p_campaign_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_campaign RECORD;
  v_result JSONB;
BEGIN
  SELECT 
    sm_verification_status,
    task_completed_verified,
    task_verification_method,
    screenshot_verified,
    screenshot_authenticity_score,
    screenshot_verification_method,
    admin_reviewed_at,
    verification_attempts,
    last_verified_at
  INTO v_campaign
  FROM creator_campaigns
  WHERE id = p_campaign_id;
  
  IF v_campaign IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Campaign not found');
  END IF;
  
  v_result := jsonb_build_object(
    'sm_verification_status', v_campaign.sm_verification_status,
    'task_completed_verified', v_campaign.task_completed_verified,
    'task_verification_method', v_campaign.task_verification_method,
    'screenshot_verified', v_campaign.screenshot_verified,
    'screenshot_authenticity_score', v_campaign.screenshot_authenticity_score,
    'screenshot_verification_method', v_campaign.screenshot_verification_method,
    'admin_reviewed_at', v_campaign.admin_reviewed_at,
    'verification_attempts', v_campaign.verification_attempts,
    'last_verified_at', v_campaign.last_verified_at
  );
  
  RETURN jsonb_build_object('ok', true, 'summary', v_result);
END;
$$;

-- Mark contest entry for admin review
CREATE OR REPLACE FUNCTION mark_contest_entry_for_review(p_entry_id UUID, p_reason TEXT DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_entry_id UUID;
BEGIN
  UPDATE contest_entries
  SET 
    verification_status = 'needs_review',
    updated_at = NOW()
  WHERE id = p_entry_id
  RETURNING id INTO v_entry_id;
  
  IF v_entry_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Entry not found');
  END IF;
  
  -- Log verification result
  INSERT INTO contest_entry_verification_results (
    contest_entry_id,
    verification_type,
    verification_method,
    status,
    details_json,
    verified_at
  ) VALUES (
    p_entry_id,
    'admin_review',
    'admin',
    'pending',
    jsonb_build_object('reason', p_reason, 'marked_for_review_at', NOW()),
    NOW()
  );
  
  RETURN jsonb_build_object('ok', true, 'entry_id', v_entry_id);
END;
$$;

-- Mark SM panel submission for admin review
CREATE OR REPLACE FUNCTION mark_sm_panel_for_review(p_campaign_id UUID, p_reason TEXT DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_campaign_id UUID;
BEGIN
  UPDATE creator_campaigns
  SET 
    sm_verification_status = 'needs_review',
    updated_at = NOW()
  WHERE id = p_campaign_id
  RETURNING id INTO v_campaign_id;
  
  IF v_campaign_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Campaign not found');
  END IF;
  
  -- Log verification result
  INSERT INTO sm_panel_verification_results (
    creator_campaign_id,
    verification_type,
    verification_method,
    status,
    details_json,
    verified_at
  ) VALUES (
    p_campaign_id,
    'admin_review',
    'admin',
    'pending',
    jsonb_build_object('reason', p_reason, 'marked_for_review_at', NOW()),
    NOW()
  );
  
  RETURN jsonb_build_object('ok', true, 'campaign_id', v_campaign_id);
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION get_contest_entry_verification_summary(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_sm_panel_verification_summary(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION mark_contest_entry_for_review(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION mark_sm_panel_for_review(UUID, TEXT) TO authenticated;
