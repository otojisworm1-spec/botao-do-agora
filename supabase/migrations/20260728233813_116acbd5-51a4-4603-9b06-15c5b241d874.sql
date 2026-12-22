ALTER TABLE public.ui_settings
  ADD COLUMN IF NOT EXISTS activity_voice text NOT NULL DEFAULT 'feminino';

ALTER TABLE public.activity_categories
  ADD COLUMN IF NOT EXISTS folder_name text;

CREATE TABLE IF NOT EXISTS public.media_activity_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  category_code text NOT NULL,
  voice text NOT NULL DEFAULT 'feminino',
  folder_key text NOT NULL,
  shown_at timestamptz NOT NULL DEFAULT now(),
  completed boolean NOT NULL DEFAULT false,
  completed_at timestamptz
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.media_activity_events TO authenticated;
GRANT ALL ON public.media_activity_events TO service_role;

ALTER TABLE public.media_activity_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Media events own all" ON public.media_activity_events
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS media_activity_events_user_cat_idx
  ON public.media_activity_events (user_id, category_code, shown_at DESC);