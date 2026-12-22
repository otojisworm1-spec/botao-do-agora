DROP POLICY IF EXISTS "email_settings_read_authenticated" ON public.email_settings;
CREATE POLICY "email_settings_read_admin" ON public.email_settings
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));