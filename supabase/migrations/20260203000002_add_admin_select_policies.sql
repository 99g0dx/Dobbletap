-- Quick fix: Add admin SELECT policies for contest_entries and creator_campaigns
-- This allows admins to read all entries/submissions for review

-- SELECT contest_entries: Allow admins to read all entries for review
DROP POLICY IF EXISTS contest_entries_select_admin ON contest_entries;
CREATE POLICY contest_entries_select_admin ON contest_entries
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles WHERE user_id = auth.uid() AND role = 'admin')
  );

-- SELECT creator_campaigns: Allow admins to read all submissions for review
DROP POLICY IF EXISTS creator_campaigns_select_admin ON creator_campaigns;
CREATE POLICY creator_campaigns_select_admin ON creator_campaigns
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles WHERE user_id = auth.uid() AND role = 'admin')
  );
