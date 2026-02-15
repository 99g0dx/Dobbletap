-- Fix infinite recursion in profiles_select_admin policy.
-- The policy queried profiles to check role, which triggered the same policy.
-- Solution: use a SECURITY DEFINER function that bypasses RLS.

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles WHERE user_id = auth.uid() AND role = 'admin'
  );
$$;

-- Recreate profiles admin policy using the helper function
DROP POLICY IF EXISTS profiles_select_admin ON profiles;
CREATE POLICY profiles_select_admin ON profiles
  FOR SELECT USING (public.is_admin());

-- Also update wallet_ledger to use the same helper for consistency
DROP POLICY IF EXISTS wallet_ledger_select_admin ON wallet_ledger;
CREATE POLICY wallet_ledger_select_admin ON wallet_ledger
  FOR SELECT USING (public.is_admin());
