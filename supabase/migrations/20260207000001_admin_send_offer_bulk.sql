-- Bulk send offers: admin can send one campaign to many creators by email (no ownership or balance check).

CREATE OR REPLACE FUNCTION public.admin_send_offer_to_emails(
  p_campaign_id UUID,
  p_emails JSONB,
  p_rate NUMERIC,
  p_deadline TIMESTAMPTZ DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email TEXT;
  v_creator_id UUID;
  v_sent INT := 0;
  v_skipped INT := 0;
  v_errors JSONB := '[]'::jsonb;
  v_emails_arr TEXT[];
  i INT;
BEGIN
  IF jsonb_typeof(p_emails) <> 'array' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'p_emails must be an array of strings');
  END IF;

  SELECT ARRAY(SELECT jsonb_array_elements_text(p_emails)) INTO v_emails_arr;
  IF array_length(v_emails_arr, 1) IS NULL OR array_length(v_emails_arr, 1) = 0 THEN
    RETURN jsonb_build_object('ok', true, 'sent', 0, 'skipped', 0, 'errors', v_errors);
  END IF;

  FOR i IN 1 .. array_length(v_emails_arr, 1) LOOP
    v_email := LOWER(TRIM(v_emails_arr[i]));
    IF v_email = '' THEN
      v_errors := v_errors || jsonb_build_object('email', v_emails_arr[i], 'error', 'Empty email');
      v_skipped := v_skipped + 1;
      CONTINUE;
    END IF;

    SELECT user_id INTO v_creator_id
    FROM profiles
    WHERE LOWER(TRIM(email)) = v_email
    LIMIT 1;

    IF v_creator_id IS NULL THEN
      v_errors := v_errors || jsonb_build_object('email', v_email, 'error', 'Creator not found');
      v_skipped := v_skipped + 1;
      CONTINUE;
    END IF;

    BEGIN
      INSERT INTO creator_campaigns (creator_id, campaign_id, status, rate, deadline, offer_date)
      VALUES (v_creator_id, p_campaign_id, 'offered', p_rate, p_deadline, NOW())
      ON CONFLICT (creator_id, campaign_id) DO NOTHING;
      IF FOUND THEN
        v_sent := v_sent + 1;
      ELSE
        v_skipped := v_skipped + 1;
        v_errors := v_errors || jsonb_build_object('email', v_email, 'error', 'Already offered');
      END IF;
    EXCEPTION WHEN OTHERS THEN
      v_errors := v_errors || jsonb_build_object('email', v_email, 'error', SQLERRM);
      v_skipped := v_skipped + 1;
    END;
  END LOOP;

  RETURN jsonb_build_object('ok', true, 'sent', v_sent, 'skipped', v_skipped, 'errors', v_errors);
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_send_offer_to_emails(UUID, JSONB, NUMERIC, TIMESTAMPTZ) TO service_role;
