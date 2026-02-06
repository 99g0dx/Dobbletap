-- Discovery favorites: agencies/brands can favorite creators they see in Discover.
CREATE TABLE IF NOT EXISTS public.creator_favorites (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  creator_id UUID NOT NULL REFERENCES public.creators(creator_id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, creator_id)
);

CREATE INDEX IF NOT EXISTS idx_creator_favorites_user ON public.creator_favorites(user_id);
CREATE INDEX IF NOT EXISTS idx_creator_favorites_creator ON public.creator_favorites(creator_id);

ALTER TABLE public.creator_favorites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS creator_favorites_select_own ON public.creator_favorites;
CREATE POLICY creator_favorites_select_own ON public.creator_favorites
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS creator_favorites_insert_own ON public.creator_favorites;
CREATE POLICY creator_favorites_insert_own ON public.creator_favorites
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS creator_favorites_delete_own ON public.creator_favorites;
CREATE POLICY creator_favorites_delete_own ON public.creator_favorites
  FOR DELETE USING (auth.uid() = user_id);

COMMENT ON TABLE public.creator_favorites IS 'Agency/brand users favorite creators from Discover for quick access.';
