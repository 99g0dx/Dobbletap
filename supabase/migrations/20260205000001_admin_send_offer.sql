-- Admin helper for sending offers without needing to own the campaign

CREATE OR REPLACE FUNCTION public.admin_send_offer_to_email(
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
BEGIN
  SELECT user_id INTO v_creator_id
  FROM profiles
  WHERE LOWER(TRIM(email)) = LOWER(TRIM(p_creator_email))
  LIMIT 1;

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

GRANT EXECUTE ON FUNCTION public.admin_send_offer_to_email(UUID, TEXT, NUMERIC, TIMESTAMPTZ) TO service_role;
