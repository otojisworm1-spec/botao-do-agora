-- 1. Categories: public visibility flag
ALTER TABLE public.activity_categories ADD COLUMN IF NOT EXISTS is_public boolean NOT NULL DEFAULT true;

-- 2. Subcategories
CREATE TABLE public.activity_subcategories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_code text NOT NULL REFERENCES public.activity_categories(code) ON DELETE CASCADE,
  code text NOT NULL,
  label text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (category_code, code)
);
GRANT SELECT ON public.activity_subcategories TO authenticated;
GRANT ALL ON public.activity_subcategories TO service_role;
ALTER TABLE public.activity_subcategories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "subcategories readable by authenticated" ON public.activity_subcategories
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "subcategories manageable by admins" ON public.activity_subcategories
  FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER set_updated_at_activity_subcategories BEFORE UPDATE ON public.activity_subcategories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. Activities get a subcategory
ALTER TABLE public.activity_items ADD COLUMN IF NOT EXISTS subcategory_id uuid REFERENCES public.activity_subcategories(id) ON DELETE SET NULL;

-- 4. Flows
CREATE TABLE public.activity_flows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  category_code text NOT NULL REFERENCES public.activity_categories(code) ON DELETE CASCADE,
  subcategory_id uuid REFERENCES public.activity_subcategories(id) ON DELETE SET NULL,
  is_active boolean NOT NULL DEFAULT true,
  is_premium boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.activity_flows TO authenticated;
GRANT ALL ON public.activity_flows TO service_role;
ALTER TABLE public.activity_flows ENABLE ROW LEVEL SECURITY;
CREATE POLICY "flows readable by authenticated" ON public.activity_flows
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "flows manageable by admins" ON public.activity_flows
  FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER set_updated_at_activity_flows BEFORE UPDATE ON public.activity_flows
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. Flow steps
CREATE TABLE public.activity_flow_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  flow_id uuid NOT NULL REFERENCES public.activity_flows(id) ON DELETE CASCADE,
  position integer NOT NULL DEFAULT 0,
  category_code text NOT NULL REFERENCES public.activity_categories(code) ON DELETE CASCADE,
  subcategory_id uuid REFERENCES public.activity_subcategories(id) ON DELETE SET NULL,
  selection_mode text NOT NULL DEFAULT 'random_cycle',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX activity_flow_steps_flow_idx ON public.activity_flow_steps(flow_id, position);
GRANT SELECT ON public.activity_flow_steps TO authenticated;
GRANT ALL ON public.activity_flow_steps TO service_role;
ALTER TABLE public.activity_flow_steps ENABLE ROW LEVEL SECURITY;
CREATE POLICY "flow steps readable by authenticated" ON public.activity_flow_steps
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "flow steps manageable by admins" ON public.activity_flow_steps
  FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER set_updated_at_activity_flow_steps BEFORE UPDATE ON public.activity_flow_steps
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. Per-user shuffle cycle history
CREATE TABLE public.user_subcategory_cycle (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  subcategory_id uuid NOT NULL REFERENCES public.activity_subcategories(id) ON DELETE CASCADE,
  activity_id uuid NOT NULL REFERENCES public.activity_items(id) ON DELETE CASCADE,
  used_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, subcategory_id, activity_id)
);
CREATE INDEX user_subcategory_cycle_lookup_idx ON public.user_subcategory_cycle(user_id, subcategory_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_subcategory_cycle TO authenticated;
GRANT ALL ON public.user_subcategory_cycle TO service_role;
ALTER TABLE public.user_subcategory_cycle ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own cycle history" ON public.user_subcategory_cycle
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 7. Seed: Ancoragem + Conectores, hide legacy categories
INSERT INTO public.activity_categories (code, label, sort_order, is_public) VALUES
  ('ancoragem', 'Ancoragem', 2, true),
  ('conectores', 'Conectores', 99, false)
ON CONFLICT (code) DO UPDATE SET label = EXCLUDED.label, is_public = EXCLUDED.is_public;

UPDATE public.activity_categories SET is_public = false
WHERE code IN ('sono','desestressar','relaxar','ansiedade','foco','espiritualidade');

INSERT INTO public.activity_subcategories (category_code, code, label, sort_order) VALUES
  ('ancoragem','regulacao-ansiedade','Regulação de Ansiedade',0),
  ('ancoragem','regulacao-estresse','Regulação de Estresse',1),
  ('ancoragem','regulacao-sono','Regulação do Sono',2),
  ('ancoragem','lidando-preocupacao','Lidando com a Preocupação',3),
  ('ancoragem','desacelerando-pensamento','Desacelerando o Pensamento',4),
  ('conectores','entrada','Entrada',0),
  ('conectores','reconexao','Reconexão',1),
  ('conectores','preparacao','Preparação',2),
  ('conectores','fechamento','Fechamento',3)
ON CONFLICT (category_code, code) DO NOTHING;

-- Default "Geral" subcategory for every other category, so existing activities have a home
INSERT INTO public.activity_subcategories (category_code, code, label, sort_order)
SELECT code, 'geral', 'Geral', 0 FROM public.activity_categories WHERE code NOT IN ('ancoragem','conectores')
ON CONFLICT (category_code, code) DO NOTHING;

UPDATE public.activity_items ai
SET subcategory_id = s.id
FROM public.activity_subcategories s
WHERE ai.subcategory_id IS NULL AND s.category_code = ai.category AND s.code = 'geral';

-- 8. Seed flows: one per public entry point
INSERT INTO public.activity_flows (name, slug, category_code, subcategory_id, is_premium, sort_order)
SELECT c.label, c.code, c.code, s.id, false, c.sort_order
FROM public.activity_categories c
JOIN public.activity_subcategories s ON s.category_code = c.code AND s.code = 'geral'
WHERE c.code IN ('home','pausa')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.activity_flows (name, slug, category_code, subcategory_id, is_premium, sort_order)
SELECT s.label, 'ancoragem-' || s.code, 'ancoragem', s.id, true, s.sort_order
FROM public.activity_subcategories s
WHERE s.category_code = 'ancoragem'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.activity_flow_steps (flow_id, position, category_code, subcategory_id)
SELECT f.id, 0, f.category_code, f.subcategory_id
FROM public.activity_flows f
WHERE NOT EXISTS (SELECT 1 FROM public.activity_flow_steps st WHERE st.flow_id = f.id);