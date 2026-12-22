-- 1) categories: stable id, icon, clickable, timestamps
ALTER TABLE public.activity_categories
  ADD COLUMN IF NOT EXISTS id uuid NOT NULL DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS icon text NOT NULL DEFAULT 'sparkles',
  ADD COLUMN IF NOT EXISTS is_clickable boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE UNIQUE INDEX IF NOT EXISTS activity_categories_id_key ON public.activity_categories(id);

DROP TRIGGER IF EXISTS set_activity_categories_updated_at ON public.activity_categories;
CREATE TRIGGER set_activity_categories_updated_at
  BEFORE UPDATE ON public.activity_categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2) subcategories: relation by id + visibility/clickable flags
ALTER TABLE public.activity_subcategories
  ADD COLUMN IF NOT EXISTS category_id uuid,
  ADD COLUMN IF NOT EXISTS is_visible boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS is_clickable boolean NOT NULL DEFAULT true;

UPDATE public.activity_subcategories s
SET category_id = c.id
FROM public.activity_categories c
WHERE c.code = s.category_code AND s.category_id IS DISTINCT FROM c.id;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'activity_subcategories_category_id_fkey'
  ) THEN
    ALTER TABLE public.activity_subcategories
      ADD CONSTRAINT activity_subcategories_category_id_fkey
      FOREIGN KEY (category_id) REFERENCES public.activity_categories(id) ON DELETE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS activity_subcategories_category_id_idx
  ON public.activity_subcategories(category_id);

DROP TRIGGER IF EXISTS set_activity_subcategories_updated_at ON public.activity_subcategories;
CREATE TRIGGER set_activity_subcategories_updated_at
  BEFORE UPDATE ON public.activity_subcategories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3) system menu items
CREATE TABLE IF NOT EXISTS public.menu_system_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  label text NOT NULL,
  icon text NOT NULL DEFAULT 'sparkles',
  sort_order integer NOT NULL DEFAULT 0,
  is_visible boolean NOT NULL DEFAULT true,
  is_clickable boolean NOT NULL DEFAULT true,
  requires_premium boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.menu_system_items TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.menu_system_items TO authenticated;
GRANT ALL ON public.menu_system_items TO service_role;

ALTER TABLE public.menu_system_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "menu system items readable" ON public.menu_system_items;
CREATE POLICY "menu system items readable" ON public.menu_system_items
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "menu system items admin manage" ON public.menu_system_items;
CREATE POLICY "menu system items admin manage" ON public.menu_system_items
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP TRIGGER IF EXISTS set_menu_system_items_updated_at ON public.menu_system_items;
CREATE TRIGGER set_menu_system_items_updated_at
  BEFORE UPDATE ON public.menu_system_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.menu_system_items (key, label, icon, sort_order, requires_premium) VALUES
  ('assistant', 'Assistente de Voz', 'mic', 100, true),
  ('history', 'Meu histórico e progressão', 'line-chart', 101, false),
  ('personalization', 'Personalização', 'palette', 102, false),
  ('journal', 'Meu Diário Mental', 'book-open', 103, false)
ON CONFLICT (key) DO NOTHING;