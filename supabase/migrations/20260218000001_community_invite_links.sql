-- Community Invite Links: public invite links for brands to grow their fan community.
-- Fans click the link → either connect existing DT account or sign up.

-- ============================================================
-- 1. community_invite_links (one active per brand)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.community_invite_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  enabled BOOLEAN DEFAULT true,
  created_by UUID NOT NULL REFERENCES auth.users(id),
  join_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Only one active link per brand at a time
CREATE UNIQUE INDEX IF NOT EXISTS idx_community_invite_links_active
  ON public.community_invite_links(brand_user_id) WHERE enabled = true;

CREATE INDEX IF NOT EXISTS idx_community_invite_links_token
  ON public.community_invite_links(token);

DROP TRIGGER IF EXISTS update_community_invite_links_updated_at ON public.community_invite_links;
CREATE TRIGGER update_community_invite_links_updated_at
  BEFORE UPDATE ON public.community_invite_links
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE public.community_invite_links ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS community_invite_links_select_own ON public.community_invite_links;
CREATE POLICY community_invite_links_select_own ON public.community_invite_links
  FOR SELECT USING (auth.uid() = brand_user_id);

DROP POLICY IF EXISTS community_invite_links_insert_own ON public.community_invite_links;
CREATE POLICY community_invite_links_insert_own ON public.community_invite_links
  FOR INSERT WITH CHECK (auth.uid() = brand_user_id);

DROP POLICY IF EXISTS community_invite_links_update_own ON public.community_invite_links;
CREATE POLICY community_invite_links_update_own ON public.community_invite_links
  FOR UPDATE USING (auth.uid() = brand_user_id) WITH CHECK (auth.uid() = brand_user_id);

-- ============================================================
-- 2. community_fan_connect_tokens (Path B: pending DT signups)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.community_fan_connect_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_fan_id UUID NOT NULL REFERENCES public.brand_fans(id) ON DELETE CASCADE,
  brand_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'expired')),
  expires_at TIMESTAMPTZ DEFAULT NOW() + INTERVAL '30 days',
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cfct_token ON public.community_fan_connect_tokens(token);
CREATE INDEX IF NOT EXISTS idx_cfct_brand_fan ON public.community_fan_connect_tokens(brand_fan_id);

ALTER TABLE public.community_fan_connect_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS cfct_select_own ON public.community_fan_connect_tokens;
CREATE POLICY cfct_select_own ON public.community_fan_connect_tokens
  FOR SELECT USING (auth.uid() = brand_user_id);

-- ============================================================
-- 3. Add phone column to brand_fans if missing
-- ============================================================
ALTER TABLE public.brand_fans ADD COLUMN IF NOT EXISTS phone TEXT;

-- ============================================================
-- 4. RPCs (all SECURITY DEFINER)
-- ============================================================

-- 4a. Public: get invite by token (no auth required)
CREATE OR REPLACE FUNCTION public.get_community_invite_by_token(p_token TEXT)
RETURNS TABLE(
  id UUID,
  brand_user_id UUID,
  brand_name TEXT,
  token TEXT,
  enabled BOOLEAN,
  join_count INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT
    cil.id,
    cil.brand_user_id,
    COALESCE(p.brand_name, p.full_name, 'Community') AS brand_name,
    cil.token,
    cil.enabled,
    cil.join_count
  FROM public.community_invite_links cil
  LEFT JOIN public.profiles p ON p.user_id = cil.brand_user_id
  WHERE cil.token = p_token
    AND cil.enabled = true;
END;
$$;

-- 4b. Brand admin: generate new invite link (disables old, creates new)
CREATE OR REPLACE FUNCTION public.generate_community_invite_link(p_brand_user_id UUID)
RETURNS TABLE(
  id UUID,
  token TEXT,
  enabled BOOLEAN,
  join_count INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_new_token TEXT;
  v_id UUID;
BEGIN
  -- Only the brand owner can generate
  IF auth.uid() IS NULL OR auth.uid() != p_brand_user_id THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  -- Disable any existing active link
  UPDATE public.community_invite_links
  SET enabled = false, updated_at = NOW()
  WHERE community_invite_links.brand_user_id = p_brand_user_id
    AND community_invite_links.enabled = true;

  -- Generate 12-char hex token
  v_new_token := encode(gen_random_bytes(6), 'hex');

  -- Insert new link
  INSERT INTO public.community_invite_links (brand_user_id, token, enabled, created_by, join_count)
  VALUES (p_brand_user_id, v_new_token, true, auth.uid(), 0)
  RETURNING community_invite_links.id INTO v_id;

  RETURN QUERY
  SELECT cil.id, cil.token, cil.enabled, cil.join_count
  FROM public.community_invite_links cil
  WHERE cil.id = v_id;
END;
$$;

-- 4c. Brand admin: revoke invite link
CREATE OR REPLACE FUNCTION public.revoke_community_invite_link(p_brand_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF auth.uid() IS NULL OR auth.uid() != p_brand_user_id THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  UPDATE public.community_invite_links
  SET enabled = false, updated_at = NOW()
  WHERE community_invite_links.brand_user_id = p_brand_user_id
    AND community_invite_links.enabled = true;
END;
$$;
