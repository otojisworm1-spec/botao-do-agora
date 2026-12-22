CREATE POLICY "activities audio readable by authenticated"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'activities');
CREATE POLICY "activities audio admin insert"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'activities' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "activities audio admin update"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'activities' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "activities audio admin delete"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'activities' AND public.has_role(auth.uid(), 'admin'));