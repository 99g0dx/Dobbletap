-- Gate send_offer_to_email on brand wallet balance (Option A: check only, no reserve).

CREATE OR REPLACE FUNCTION public.send_offer_to_email(
  p_campaign_id UUID,
  p_creator_email TEXT,
  p_rate NUMERIC,
  p_deadline TIMESTAMPTZ DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_creator_id UUID;
  v_owner UUID;
  v_wallet_id UUID;
  v_balance NUMERIC;
BEGIN
  SELECT created_by INTO v_owner FROM campaigns WHERE campaign_id = p_campaign_id;
  IF v_owner IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Campaign not found');
  END IF;
  IF v_owner <> auth.uid() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Not campaign owner');
  END IF;

  -- Ensure brand wallet exists and check balance
  v_wallet_id := public.get_or_create_brand_wallet(v_owner);
  SELECT balance_ngn INTO v_balance FROM public.brand_wallets WHERE wallet_id = v_wallet_id;
  IF v_balance IS NULL OR v_balance < p_rate THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Insufficient balance');
  END IF;

  SELECT user_id INTO v_creator_id FROM profiles WHERE LOWER(TRIM(email)) = LOWER(TRIM(p_creator_email)) LIMIT 1;
  IF v_creator_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Creator not found');
  END IF;

  INSERT INTO creator_campaigns (creator_id, campaign_id, status, rate, deadline, offer_date)
  VALUES (v_creator_id, p_campaign_id, 'offered', p_rate, p_deadline, NOW())
  ON CONFLICT (creator_id, campaign_id) DO NOTHING;

  RETURN jsonb_build_object('ok', true);
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'error', SQLERRM);
END;
$$;
