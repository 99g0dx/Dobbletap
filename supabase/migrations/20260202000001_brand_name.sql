-- Add brand_name to profiles; backfill; update handle_new_user to set brand_name and use it for creators.display_name

-- 1. Add column and backfill
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS brand_name TEXT;
UPDATE public.profiles SET brand_name = full_name WHERE brand_name IS NULL AND full_name IS NOT NULL;
UPDATE public.profiles SET brand_name = '' WHERE brand_name IS NULL;

-- 2. Replace handle_new_user to set brand_name and use it for creators.display_name
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  new_wallet_id UUID;
  v_brand_name TEXT;
  v_full_name TEXT;
BEGIN
  v_full_name := COALESCE(NEW.raw_user_meta_data->>'full_name', '');
  v_brand_name := COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'brand_name'), ''), v_full_name);

  INSERT INTO public.profiles (
    user_id,
    email,
    full_name,
    brand_name,
    phone,
    account_type,
    created_at,
    updated_at
  )
  VALUES (
    NEW.id,
    NEW.email,
    v_full_name,
    v_brand_name,
    COALESCE(NEW.raw_user_meta_data->>'phone', ''),
    COALESCE(NEW.raw_user_meta_data->>'account_type', 'creator'),
    NOW(),
    NOW()
  )
  ON CONFLICT (user_id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = COALESCE(NULLIF(TRIM(EXCLUDED.full_name), ''), public.profiles.full_name),
    brand_name = COALESCE(NULLIF(TRIM(EXCLUDED.brand_name), ''), public.profiles.brand_name),
    phone = COALESCE(EXCLUDED.phone, public.profiles.phone),
    account_type = COALESCE(EXCLUDED.account_type, public.profiles.account_type),
    updated_at = NOW();

  INSERT INTO public.creators (creator_id, display_name, created_at, updated_at)
  VALUES (NEW.id, v_brand_name, NOW(), NOW())
  ON CONFLICT (creator_id) DO NOTHING;

  SELECT wallet_id INTO new_wallet_id FROM public.wallets WHERE owner_id = NEW.id;
  IF new_wallet_id IS NULL THEN
    INSERT INTO public.wallets (owner_id, currency) VALUES (NEW.id, 'NGN') RETURNING wallet_id INTO new_wallet_id;
  END IF;

  UPDATE public.creators SET wallet_id = new_wallet_id WHERE creator_id = NEW.id AND wallet_id IS NULL;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
