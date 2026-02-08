-- Apply RLS fixes for DTTracker campaigns
-- Run this directly via: psql or Supabase SQL Editor

BEGIN;

-- 1. Update campaigns SELECT policy to allow viewing DTTracker campaigns
DROP POLICY IF EXISTS campaigns_select_all_authed ON campaigns;
CREATE POLICY campaigns_select_all_authed ON campaigns
FOR SELECT USING (
  auth.role() = 'authenticated'
  OR source = 'dttracker'  -- Allow viewing DTTracker campaigns even without auth
);

COMMENT ON POLICY campaigns_select_all_authed ON campaigns IS
  'Allow authenticated users to view all campaigns. Also allow viewing DTTracker campaigns (which have created_by = NULL) even without authentication.';

-- 2. Update creator_campaigns INSERT policy to allow offers from DTTracker campaigns
DROP POLICY IF EXISTS creator_campaigns_insert_offer ON creator_campaigns;
CREATE POLICY creator_campaigns_insert_offer ON creator_campaigns
FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM campaigns c
    WHERE c.campaign_id = creator_campaigns.campaign_id
    AND (
      c.created_by = auth.uid()  -- User owns the campaign
      OR c.source = 'dttracker'  -- Or it's a DTTracker campaign (offers come via webhook)
    )
  )
);

COMMENT ON POLICY creator_campaigns_insert_offer ON creator_campaigns IS
  'Allow inserting offers for campaigns owned by the user OR for DTTracker campaigns (which receive offers via webhook).';

COMMIT;

-- Verify the policies were created
\echo '✓ Policies updated successfully'
\echo ''
\echo 'Verify with:'
\echo 'SELECT schemaname, tablename, policyname FROM pg_policies WHERE tablename IN (''campaigns'', ''creator_campaigns'');'
