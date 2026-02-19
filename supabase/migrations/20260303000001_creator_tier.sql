-- Creator tier: rising -> building -> pro -> elite based on completed campaigns + contest wins.
-- Tier is updated when creator_campaigns.status becomes 'paid' (including contest payouts).

-- 1. Add tier columns to creators
ALTER TABLE public.creators
  ADD COLUMN IF NOT EXISTS tier TEXT NOT NULL DEFAULT 'rising'
    CHECK (tier IN ('rising', 'building', 'pro', 'elite'));
ALTER TABLE public.creators
  ADD COLUMN IF NOT EXISTS tier_updated_at TIMESTAMPTZ;

COMMENT ON COLUMN public.creators.tier IS 'Creator tier: rising (0), building (1-4), pro (5-14), elite (15+ completions)';
COMMENT ON COLUMN public.creators.tier_updated_at IS 'Last time tier was recomputed';

-- 2. Function: compute and set tier for one creator
-- "Completed" = creator_campaigns with status = 'paid' (includes contest payouts, one row per creator per campaign/contest)
CREATE OR REPLACE FUNCTION public.compute_creator_tier(p_creator_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_paid_count INT;
  v_tier TEXT;
BEGIN
  SELECT COALESCE(COUNT(*), 0) INTO v_paid_count
  FROM creator_campaigns
  WHERE creator_id = p_creator_id AND status = 'paid';

  IF v_paid_count >= 15 THEN
    v_tier := 'elite';
  ELSIF v_paid_count >= 5 THEN
    v_tier := 'pro';
  ELSIF v_paid_count >= 1 THEN
    v_tier := 'building';
  ELSE
    v_tier := 'rising';
  END IF;

  UPDATE public.creators
  SET tier = v_tier, tier_updated_at = NOW()
  WHERE creator_id = p_creator_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.compute_creator_tier(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.compute_creator_tier(UUID) TO service_role;

COMMENT ON FUNCTION public.compute_creator_tier(UUID) IS 'Recompute creator tier from count of creator_campaigns with status = paid; updates creators.tier and tier_updated_at';

-- 3. Trigger: when creator_campaigns becomes paid, update creator tier
CREATE OR REPLACE FUNCTION public.trigger_compute_creator_tier_on_paid()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'paid' THEN
    PERFORM public.compute_creator_tier(NEW.creator_id);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_creator_tier_on_paid ON creator_campaigns;
CREATE TRIGGER trigger_creator_tier_on_paid
  AFTER INSERT OR UPDATE OF status ON creator_campaigns
  FOR EACH ROW
  WHEN (NEW.status = 'paid')
  EXECUTE FUNCTION public.trigger_compute_creator_tier_on_paid();

-- 4. RPC: return tier and progress to next tier for creator (for dashboard UI)
CREATE OR REPLACE FUNCTION public.get_creator_tier_progress(p_creator_id UUID)
RETURNS TABLE (tier TEXT, completed_count BIGINT, next_tier TEXT, completions_needed_for_next BIGINT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_paid_count BIGINT;
  v_tier TEXT;
  v_next TEXT;
  v_needed BIGINT;
BEGIN
  SELECT c.tier INTO v_tier FROM creators c WHERE c.creator_id = p_creator_id;
  IF v_tier IS NULL THEN
    tier := 'rising';
    completed_count := 0;
    next_tier := 'building';
    completions_needed_for_next := 1;
    RETURN NEXT;
    RETURN;
  END IF;
  SELECT COALESCE(COUNT(*), 0) INTO v_paid_count
  FROM creator_campaigns
  WHERE creator_id = p_creator_id AND status = 'paid';
  IF v_tier = 'elite' THEN
    v_next := NULL;
    v_needed := 0;
  ELSIF v_tier = 'pro' THEN
    v_next := 'elite';
    v_needed := GREATEST(0, 15 - v_paid_count);
  ELSIF v_tier = 'building' THEN
    v_next := 'pro';
    v_needed := GREATEST(0, 5 - v_paid_count);
  ELSE
    v_next := 'building';
    v_needed := GREATEST(0, 1 - v_paid_count);
  END IF;
  tier := v_tier;
  completed_count := v_paid_count;
  next_tier := v_next;
  completions_needed_for_next := v_needed;
  RETURN NEXT;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_creator_tier_progress(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_creator_tier_progress(UUID) TO service_role;

COMMENT ON FUNCTION public.get_creator_tier_progress(UUID) IS 'Returns tier, completed_count, next_tier, completions_needed_for_next for creator dashboard';

-- 5. Backfill: compute tier for all existing creators
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN SELECT creator_id FROM public.creators
  LOOP
    PERFORM public.compute_creator_tier(r.creator_id);
  END LOOP;
END;
$$;
