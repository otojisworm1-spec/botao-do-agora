CREATE TABLE public.activity_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  category text NOT NULL,
  language text NOT NULL DEFAULT 'pt-BR',
  voice_gender text NOT NULL DEFAULT 'female',
  text text NOT NULL,
  script_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  audio_url text,
  storage_path text,
  timeline_json jsonb NOT NULL DEFAULT '{"segments":[]}'::jsonb,
  duration_ms integer NOT NULL DEFAULT 0,
  timeline_source text NOT NULL DEFAULT 'manual',
  status text NOT NULL DEFAULT 'draft',
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.activity_items TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.activity_items TO authenticated;
GRANT ALL ON public.activity_items TO service_role;
ALTER TABLE public.activity_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "activity_items readable when published" ON public.activity_items
  FOR SELECT USING ((is_active AND status = 'ready') OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "activity_items admin manage" ON public.activity_items
  FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE INDEX activity_items_lookup_idx ON public.activity_items (category, language, voice_gender, is_active, status);
CREATE TRIGGER activity_items_updated_at BEFORE UPDATE ON public.activity_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.app_settings (
  key text PRIMARY KEY,
  value text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.app_settings TO authenticated;
GRANT ALL ON public.app_settings TO service_role;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "app_settings admin manage" ON public.app_settings
  FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER app_settings_updated_at BEFORE UPDATE ON public.app_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.languages (
  code text PRIMARY KEY,
  label text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0
);
GRANT SELECT ON public.languages TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.languages TO authenticated;
GRANT ALL ON public.languages TO service_role;
ALTER TABLE public.languages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "languages readable" ON public.languages FOR SELECT USING (true);
CREATE POLICY "languages admin manage" ON public.languages
  FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.activity_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id uuid,
  activity_title text,
  admin_id uuid,
  operation text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.activity_audit_log TO authenticated;
GRANT ALL ON public.activity_audit_log TO service_role;
ALTER TABLE public.activity_audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "audit admin read" ON public.activity_audit_log
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "audit admin insert" ON public.activity_audit_log
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));

INSERT INTO public.languages (code, label, sort_order) VALUES
  ('pt-BR', 'Português (Brasil)', 0),
  ('en-US', 'English (US)', 1);

INSERT INTO public.app_settings (key, value) VALUES
  ('VOICE_PT_MALE', ''),
  ('VOICE_PT_FEMALE', ''),
  ('VOICE_EN_MALE', ''),
  ('VOICE_EN_FEMALE', ''),
  ('STORAGE_BUCKET', 'activities'),
  ('TTS_MODEL', 'eleven_multilingual_v2'),
  ('STT_MODEL', 'scribe_v2'),
  ('TRANSLATION_MODEL', 'openai/gpt-5.6-sol'),
  ('VOICE_STABILITY', '0.5'),
  ('VOICE_SIMILARITY', '0.75'),
  ('VOICE_STYLE', '0.3'),
  ('VOICE_SPEED', '1.0');