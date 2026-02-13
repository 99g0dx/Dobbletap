-- Seed demo requests for the current user (creator).
-- Inserts sample rows into creator_requests and creator_request_items so creators can test the Requests flow.
-- Idempotent: if the user already has any creator_request_items, no new rows are added.

CREATE OR REPLACE FUNCTION public.seed_demo_requests()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID;
  v_existing INT;
  v_req1_id UUID;
  v_req2_id UUID;
  v_req3_id UUID;
  v_wallet_id UUID;
  v_display_name TEXT;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Not authenticated');
  END IF;

  -- Ensure creator row exists (same as seed_demo_campaigns)
  IF NOT EXISTS (SELECT 1 FROM creators WHERE creator_id = v_uid) THEN
    v_display_name := 'Creator';
    SELECT COALESCE(full_name, 'Creator') INTO v_display_name FROM profiles WHERE user_id = v_uid LIMIT 1;
    INSERT INTO public.creators (creator_id, display_name, created_at, updated_at)
    VALUES (v_uid, v_display_name, NOW(), NOW())
    ON CONFLICT (creator_id) DO NOTHING;

    SELECT wallet_id INTO v_wallet_id FROM public.wallets WHERE owner_id = v_uid;
    IF v_wallet_id IS NULL THEN
      INSERT INTO public.wallets (owner_id, currency) VALUES (v_uid, 'NGN') RETURNING wallet_id INTO v_wallet_id;
    END IF;
    UPDATE public.creators SET wallet_id = v_wallet_id WHERE creator_id = v_uid AND wallet_id IS NULL;
  END IF;

  -- Idempotent: skip if user already has any request items
  SELECT COUNT(*)::INT INTO v_existing FROM creator_request_items WHERE creator_id = v_uid;
  IF v_existing > 0 THEN
    RETURN jsonb_build_object('ok', true, 'message', 'You already have demo requests; no new data added.');
  END IF;

  -- Request 1: TikTok skincare
  INSERT INTO creator_requests (
    dttracker_request_id,
    campaign_id,
    campaign_type,
    campaign_brief,
    deliverables,
    posts_per_creator,
    usage_rights,
    deadline,
    urgency,
    contact_person_name,
    contact_person_email,
    contact_person_phone,
    total_creators
  ) VALUES (
    gen_random_uuid(),
    NULL,
    'TikTok Video Campaign',
    'We need creators to showcase our new summer skincare line in a 30–60 second TikTok. Focus on texture and glow; use our hero product in the first 5 seconds.',
    '["1 TikTok video, 30-60 sec", "Show hero product in first 5 sec", "Use #GlossySummer in caption"]'::jsonb,
    1,
    'Perpetual use on brand channels',
    (CURRENT_DATE + 21)::date,
    'high',
    'Jordan Lee',
    'jordan.lee@glossybeauty.demo',
    NULL,
    5
  )
  RETURNING id INTO v_req1_id;

  INSERT INTO creator_request_items (request_id, creator_id, status)
  VALUES (v_req1_id, v_uid, 'pending');

  -- Request 2: Instagram fitness
  INSERT INTO creator_requests (
    dttracker_request_id,
    campaign_id,
    campaign_type,
    campaign_brief,
    deliverables,
    posts_per_creator,
    usage_rights,
    deadline,
    urgency,
    contact_person_name,
    contact_person_email,
    contact_person_phone,
    total_creators
  ) VALUES (
    gen_random_uuid(),
    NULL,
    'Instagram Reel + Story',
    'Fitness gear unboxing and short workout clip. Show the new resistance bands and wear the branded tee in at least one clip.',
    '["1 Instagram Reel (45–60 sec)", "2 Stories with swipe-up CTA", "Tag @FitLife in caption"]'::jsonb,
    1,
    '12 months paid social',
    (CURRENT_DATE + 14)::date,
    'medium',
    'Sam Rivera',
    'sam.rivera@fitlife.demo',
    '+234 800 000 0001',
    10
  )
  RETURNING id INTO v_req2_id;

  INSERT INTO creator_request_items (request_id, creator_id, status)
  VALUES (v_req2_id, v_uid, 'pending');

  -- Request 3: Tech unboxing
  INSERT INTO creator_requests (
    dttracker_request_id,
    campaign_id,
    campaign_type,
    campaign_brief,
    deliverables,
    posts_per_creator,
    usage_rights,
    deadline,
    urgency,
    contact_person_name,
    contact_person_email,
    contact_person_phone,
    total_creators
  ) VALUES (
    gen_random_uuid(),
    NULL,
    'Unboxing & First Impressions',
    'Unbox our new wireless earbuds on camera and give first impressions. Include sound test and battery life mention. We will send the product.',
    '["1 YouTube Short or TikTok (60–90 sec)", "Unboxing + first impressions", "Mention battery life and sound quality"]'::jsonb,
    1,
    'Perpetual use on brand and retail',
    (CURRENT_DATE + 30)::date,
    'low',
    'Alex Chen',
    'alex.chen@techhub.demo',
    NULL,
    8
  )
  RETURNING id INTO v_req3_id;

  INSERT INTO creator_request_items (request_id, creator_id, status)
  VALUES (v_req3_id, v_uid, 'pending');

  RETURN jsonb_build_object('ok', true, 'message', '3 demo requests added.');
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'error', SQLERRM);
END;
$$;

GRANT EXECUTE ON FUNCTION public.seed_demo_requests() TO authenticated;
