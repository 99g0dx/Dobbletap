-- Add admin SELECT policies for profiles and wallet_ledger tables.
-- Without these, admin dashboard stats (total users, total volume) only reflect the admin's own rows.

-- profiles: allow admins to read all profiles
DROP POLICY IF EXISTS profiles_select_admin ON profiles;
CREATE POLICY profiles_select_admin ON profiles
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = auth.uid() AND p.role = 'admin')
  );

-- wallet_ledger: allow admins to read all ledger entries
DROP POLICY IF EXISTS wallet_ledger_select_admin ON wallet_ledger;
CREATE POLICY wallet_ledger_select_admin ON wallet_ledger
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles WHERE user_id = auth.uid() AND role = 'admin')
  );
