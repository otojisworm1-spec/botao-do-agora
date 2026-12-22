ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS onboarding_completed_at timestamptz;

CREATE TABLE public.pdf_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  category_code text NOT NULL REFERENCES public.activity_categories(code) ON UPDATE CASCADE,
  storage_path text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pdf_activities TO authenticated;
GRANT ALL ON public.pdf_activities TO service_role;
ALTER TABLE public.pdf_activities ENABLE ROW LEVEL SECURITY;
CREATE POLICY "pdf read active" ON public.pdf_activities FOR SELECT TO authenticated
  USING (is_active OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "pdf admin all" ON public.pdf_activities FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER pdf_activities_updated BEFORE UPDATE ON public.pdf_activities
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "activity pdfs admin insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'activity-pdfs' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "activity pdfs admin update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'activity-pdfs' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "activity pdfs admin delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'activity-pdfs' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "activity pdfs admin select" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'activity-pdfs' AND public.has_role(auth.uid(), 'admin'));

ALTER TABLE public.activity_flow_steps DROP CONSTRAINT IF EXISTS activity_flow_steps_step_type_check;
ALTER TABLE public.activity_flow_steps ADD CONSTRAINT activity_flow_steps_step_type_check
  CHECK (step_type = ANY (ARRAY['activity'::text, 'interval'::text, 'pdf'::text]));