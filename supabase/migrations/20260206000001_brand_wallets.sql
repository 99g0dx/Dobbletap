-- Brand/agency wallets: balance visibility and check before send offer (Option A).
-- Creates brand_wallets, brand_wallet_ledger, RLS, and helper to ensure wallet exists.

-- 1. brand_wallets
CREATE TABLE IF NOT EXISTS public.brand_wallets (
  wallet_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  balance_ngn NUMERIC NOT NULL DEFAULT 0 CHECK (balance_ngn >= 0),
  currency TEXT NOT NULL DEFAULT 'NGN',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id)
);

CREATE INDEX IF NOT EXISTS idx_brand_wallets_user ON public.brand_wallets(user_id);

-- 2. brand_wallet_ledger
CREATE TABLE IF NOT EXISTS public.brand_wallet_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_wallet_id UUID NOT NULL REFERENCES public.brand_wallets(wallet_id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('top_up', 'reserve', 'payout', 'refund', 'adjustment')),
  amount NUMERIC NOT NULL,
  creator_campaign_id UUID REFERENCES public.creator_campaigns(id) ON DELETE SET NULL,
  reference TEXT,
  note TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_brand_wallet_ledger_wallet ON public.brand_wallet_ledger(brand_wallet_id);
CREATE INDEX IF NOT EXISTS idx_brand_wallet_ledger_creator_campaign ON public.brand_wallet_ledger(creator_campaign_id);

-- 3. updated_at trigger for brand_wallets
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_brand_wallets_updated_at ON public.brand_wallets;
CREATE TRIGGER update_brand_wallets_updated_at
  BEFORE UPDATE ON public.brand_wallets
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 4. RLS
ALTER TABLE public.brand_wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_wallet_ledger ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS brand_wallets_select_own ON public.brand_wallets;
CREATE POLICY brand_wallets_select_own ON public.brand_wallets
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS brand_wallets_insert_own ON public.brand_wallets;
CREATE POLICY brand_wallets_insert_own ON public.brand_wallets
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS brand_wallets_update_own ON public.brand_wallets;
CREATE POLICY brand_wallets_update_own ON public.brand_wallets
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Ledger: user can only see rows for their wallet
DROP POLICY IF EXISTS brand_wallet_ledger_select_own ON public.brand_wallet_ledger;
CREATE POLICY brand_wallet_ledger_select_own ON public.brand_wallet_ledger
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.brand_wallets bw WHERE bw.wallet_id = brand_wallet_ledger.brand_wallet_id AND bw.user_id = auth.uid())
  );

-- Service role / backend will INSERT/UPDATE ledger and wallet balance; no INSERT policy for anon/authenticated on ledger.
-- Allow authenticated to read only (above). Inserts/updates from Edge/RPC use SECURITY DEFINER or service role.

-- 5. Ensure brand wallet exists for a user (called from RPC or Edge when checking balance)
CREATE OR REPLACE FUNCTION public.get_or_create_brand_wallet(p_user_id UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_wallet_id UUID;
BEGIN
  SELECT wallet_id INTO v_wallet_id FROM public.brand_wallets WHERE user_id = p_user_id LIMIT 1;
  IF v_wallet_id IS NOT NULL THEN
    RETURN v_wallet_id;
  END IF;
  INSERT INTO public.brand_wallets (user_id, currency)
  VALUES (p_user_id, 'NGN')
  RETURNING wallet_id INTO v_wallet_id;
  RETURN v_wallet_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_or_create_brand_wallet(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_or_create_brand_wallet(UUID) TO service_role;
