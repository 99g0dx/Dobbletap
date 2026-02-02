-- Community forms: shareable form per brand for collecting fans (public submit).

CREATE TABLE IF NOT EXISTS public.community_forms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  title TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_community_forms_slug ON public.community_forms(slug);
CREATE INDEX IF NOT EXISTS idx_community_forms_brand_user ON public.community_forms(brand_user_id);

ALTER TABLE public.community_forms ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS community_forms_select_own ON public.community_forms;
CREATE POLICY community_forms_select_own ON public.community_forms
  FOR SELECT USING (auth.uid() = brand_user_id);

DROP POLICY IF EXISTS community_forms_insert_own ON public.community_forms;
CREATE POLICY community_forms_insert_own ON public.community_forms
  FOR INSERT WITH CHECK (auth.uid() = brand_user_id);

DROP POLICY IF EXISTS community_forms_update_own ON public.community_forms;
CREATE POLICY community_forms_update_own ON public.community_forms
  FOR UPDATE USING (auth.uid() = brand_user_id) WITH CHECK (auth.uid() = brand_user_id);
