DROP POLICY IF EXISTS "Cats readable" ON public.activity_categories;
CREATE POLICY "Cats readable" ON public.activity_categories
FOR SELECT
TO anon, authenticated
USING (is_public = true OR public.has_role(auth.uid(), 'admin'));