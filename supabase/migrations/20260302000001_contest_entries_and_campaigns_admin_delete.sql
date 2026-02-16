-- Allow admins to delete contest entries and contest campaigns (for contests that no longer exist).
-- Uses public.is_admin() to avoid RLS recursion (see 20260214000002).

-- contest_entries: admin can DELETE (removes single entry and CASCADEs to contest_entry_verification_results)
DROP POLICY IF EXISTS contest_entries_delete_admin ON contest_entries;
CREATE POLICY contest_entries_delete_admin ON contest_entries
  FOR DELETE USING (public.is_admin());

COMMENT ON POLICY contest_entries_delete_admin ON contest_entries IS
  'Allow admins to delete contest entries (e.g. obsolete or test entries).';

-- campaigns: admin can DELETE (contest campaigns; CASCADE will remove contest_entries and related)
DROP POLICY IF EXISTS campaigns_delete_admin ON campaigns;
CREATE POLICY campaigns_delete_admin ON campaigns
  FOR DELETE USING (public.is_admin());

COMMENT ON POLICY campaigns_delete_admin ON campaigns IS
  'Allow admins to delete campaigns (e.g. contests that no longer exist). Deleting a campaign may fail if other tables reference it without ON DELETE CASCADE.';
