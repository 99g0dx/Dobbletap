-- Admin controls for profiles

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'banned')),
  ADD COLUMN IF NOT EXISTS force_logout_version INTEGER NOT NULL DEFAULT 0;

COMMENT ON COLUMN public.profiles.status IS 'active: normal user; banned: blocked by administrators';
COMMENT ON COLUMN public.profiles.force_logout_version IS 'Incremented to force clients to refresh sessions';

DROP POLICY IF EXISTS profiles_update_own ON profiles;
CREATE POLICY profiles_update_own ON profiles
FOR UPDATE USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);
