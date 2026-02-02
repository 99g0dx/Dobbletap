-- Allow agencies and brands to SELECT all creators for the Discover page.
-- Individual creators still only see their own row (creators_select_own).
-- Brand fan data (brand_fans) is separate and not shown in Discover.

DROP POLICY IF EXISTS creators_select_for_discover ON public.creators;
CREATE POLICY creators_select_for_discover ON public.creators
FOR SELECT USING (
  auth.uid() = creator_id
  OR EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = auth.uid() AND p.account_type IN ('agency', 'brand')
  )
);
