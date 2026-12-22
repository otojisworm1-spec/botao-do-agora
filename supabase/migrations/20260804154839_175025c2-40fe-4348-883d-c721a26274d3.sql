-- Reserved internal category for intervals
INSERT INTO public.activity_categories (code, label, sort_order, is_public, icon, is_clickable)
VALUES ('intervalo', 'Intervalo', 900, false, 'timer', false)
ON CONFLICT (code) DO NOTHING;

CREATE TABLE public.intervals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  internal_name text NOT NULL,
  display_text text NOT NULL DEFAULT '',
  category_code text NOT NULL DEFAULT 'intervalo' REFERENCES public.activity_categories(code),
  subcategory_id uuid REFERENCES public.activity_subcategories(id) ON DELETE SET NULL,
  duration_seconds integer NOT NULL DEFAULT 10,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.intervals TO authenticated;
GRANT ALL ON public.intervals TO service_role;

ALTER TABLE public.intervals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can read active intervals"
ON public.intervals FOR SELECT TO authenticated
USING (is_active OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins manage intervals"
ON public.intervals FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

GRANT INSERT, UPDATE, DELETE ON public.intervals TO authenticated;

CREATE OR REPLACE FUNCTION public.validate_interval_row()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.duration_seconds IS NULL OR NEW.duration_seconds < 1 OR NEW.duration_seconds > 99 THEN
    RAISE EXCEPTION 'duration_seconds must be between 1 and 99';
  END IF;
  NEW.updated_at = now();
  RETURN NEW;
END; $$;

CREATE TRIGGER intervals_validate
BEFORE INSERT OR UPDATE ON public.intervals
FOR EACH ROW EXECUTE FUNCTION public.validate_interval_row();

ALTER TABLE public.activity_flow_steps
  ADD COLUMN step_type text NOT NULL DEFAULT 'activity';

ALTER TABLE public.activity_flow_steps
  ADD CONSTRAINT activity_flow_steps_step_type_check
  CHECK (step_type IN ('activity', 'interval'));