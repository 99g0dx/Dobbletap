-- Add phone to brand_fans for bulk add and share form.

ALTER TABLE public.brand_fans
  ADD COLUMN IF NOT EXISTS phone TEXT;
