-- Brands can mark fans as favorites.
ALTER TABLE public.brand_fans
  ADD COLUMN IF NOT EXISTS is_favorite BOOLEAN NOT NULL DEFAULT false;

COMMENT ON COLUMN public.brand_fans.is_favorite IS 'Brand can mark a fan as favorite for filtering and quick access.';
