-- Agency vs Brand: add brand account type, contest_audience, brand_fans, and agency creators visible to platform.

-- 1.1 Extend profiles.account_type to include 'brand'
DO $$
DECLARE
  cname TEXT;
BEGIN
  SELECT conname INTO cname
  FROM pg_constraint
  WHERE conrelid = 'public.profiles'::regclass
    AND contype = 'c'
    AND pg_get_constraintdef(oid) LIKE '%account_type%';
  IF cname IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.profiles DROP CONSTRAINT %I', cname);
  END IF;
END $$;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_account_type_check
  CHECK (account_type IN ('creator', 'agency', 'brand'));

-- 1.1 Add contest_audience to campaigns (for contest campaigns: public vs fans_only)
ALTER TABLE public.campaigns
  ADD COLUMN IF NOT EXISTS contest_audience TEXT
  CHECK (contest_audience IS NULL OR contest_audience IN ('public', 'fans_only'))
  DEFAULT 'public';
COMMENT ON COLUMN public.campaigns.contest_audience IS 'For contest campaigns only: public = anyone can enter; fans_only = only brand_fans can enter.';

-- 1.2 Brand fans table (private to brand; used for fans_only contests)
CREATE TABLE IF NOT EXISTS public.brand_fans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('tiktok', 'instagram', 'youtube')),
  handle TEXT NOT NULL,
  followers BIGINT NOT NULL DEFAULT 0,
  email TEXT,
  creator_id UUID REFERENCES public.creators(creator_id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_brand_fans_brand_user ON public.brand_fans(brand_user_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_brand_fans_brand_platform_handle
  ON public.brand_fans(brand_user_id, platform, handle);

DROP TRIGGER IF EXISTS update_brand_fans_updated_at ON public.brand_fans;
CREATE TRIGGER update_brand_fans_updated_at
  BEFORE UPDATE ON public.brand_fans
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE public.brand_fans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS brand_fans_select_own ON public.brand_fans;
CREATE POLICY brand_fans_select_own ON public.brand_fans
  FOR SELECT USING (auth.uid() = brand_user_id);
DROP POLICY IF EXISTS brand_fans_insert_own ON public.brand_fans;
CREATE POLICY brand_fans_insert_own ON public.brand_fans
  FOR INSERT WITH CHECK (auth.uid() = brand_user_id);
DROP POLICY IF EXISTS brand_fans_update_own ON public.brand_fans;
CREATE POLICY brand_fans_update_own ON public.brand_fans
  FOR UPDATE USING (auth.uid() = brand_user_id) WITH CHECK (auth.uid() = brand_user_id);
DROP POLICY IF EXISTS brand_fans_delete_own ON public.brand_fans;
CREATE POLICY brand_fans_delete_own ON public.brand_fans
  FOR DELETE USING (auth.uid() = brand_user_id);

-- 1.3 Agency creators visible to platform: allow SELECT for managed_creators when manager is agency
DROP POLICY IF EXISTS managed_creators_select_agency_public ON public.managed_creators;
CREATE POLICY managed_creators_select_agency_public ON public.managed_creators
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.user_id = managed_creators.manager_user_id
        AND p.account_type = 'agency'
    )
  );

-- managed_creator_social_accounts: allow SELECT when parent managed_creator is owned by an agency
DROP POLICY IF EXISTS managed_creator_social_accounts_select_agency_public ON public.managed_creator_social_accounts;
CREATE POLICY managed_creator_social_accounts_select_agency_public ON public.managed_creator_social_accounts
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.managed_creators mc
      JOIN public.profiles p ON p.user_id = mc.manager_user_id
      WHERE mc.id = managed_creator_social_accounts.managed_creator_id
        AND p.account_type = 'agency'
    )
  );
