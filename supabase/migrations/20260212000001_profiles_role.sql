-- Add role to profiles for admin and future use (replaces hardcoded admin email check)

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS role TEXT DEFAULT NULL CHECK (role IS NULL OR role IN ('creator', 'agency', 'brand', 'admin'));

COMMENT ON COLUMN public.profiles.role IS 'Optional: admin for platform admins; otherwise derived from account_type or NULL';
