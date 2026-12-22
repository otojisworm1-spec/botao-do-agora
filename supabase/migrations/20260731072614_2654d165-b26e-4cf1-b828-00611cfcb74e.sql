
-- ============ EVENT LOGS ============
CREATE TABLE public.event_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  session_id text,
  event_name text NOT NULL,
  event_category text NOT NULL DEFAULT 'general',
  event_subcategory text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  platform text NOT NULL DEFAULT 'web',
  app_version text,
  timezone text,
  country text,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.event_logs TO authenticated;
GRANT ALL ON public.event_logs TO service_role;
ALTER TABLE public.event_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users insert own events" ON public.event_logs
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users read own events" ON public.event_logs
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Admins read all events" ON public.event_logs
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE INDEX idx_event_logs_user_id ON public.event_logs (user_id);
CREATE INDEX idx_event_logs_occurred_at ON public.event_logs (occurred_at DESC);
CREATE INDEX idx_event_logs_event_name ON public.event_logs (event_name);
CREATE INDEX idx_event_logs_event_category ON public.event_logs (event_category);
CREATE INDEX idx_event_logs_session_id ON public.event_logs (session_id);
CREATE INDEX idx_event_logs_cat_time ON public.event_logs (event_category, occurred_at DESC);
CREATE INDEX idx_event_logs_metadata ON public.event_logs USING gin (metadata);

-- ============ EVENT DEFINITIONS ============
CREATE TABLE public.event_definitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_name text NOT NULL UNIQUE,
  event_category text NOT NULL,
  event_subcategory text,
  label text NOT NULL,
  description text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.event_definitions TO authenticated;
GRANT ALL ON public.event_definitions TO service_role;
ALTER TABLE public.event_definitions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated read event definitions" ON public.event_definitions
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage event definitions" ON public.event_definitions
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER trg_event_definitions_updated
  BEFORE UPDATE ON public.event_definitions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.event_definitions (event_name, event_category, event_subcategory, label) VALUES
  ('signup_started','account',NULL,'Cadastro iniciado'),
  ('signup_completed','account',NULL,'Cadastro concluído'),
  ('login','account',NULL,'Login'),
  ('logout','account',NULL,'Logout'),
  ('email_confirmed','account',NULL,'Confirmação de e-mail'),
  ('password_changed','account',NULL,'Troca de senha'),
  ('password_reset_requested','account',NULL,'Recuperação de senha'),
  ('app_opened','session',NULL,'App aberto'),
  ('app_closed','session',NULL,'App fechado'),
  ('session_started','session',NULL,'Sessão iniciada'),
  ('session_ended','session',NULL,'Sessão encerrada'),
  ('screen_viewed','navigation',NULL,'Tela acessada'),
  ('screen_time','navigation',NULL,'Tempo gasto na tela'),
  ('category_opened','activity',NULL,'Categoria aberta'),
  ('subcategory_opened','activity',NULL,'Subcategoria aberta'),
  ('activity_started','activity',NULL,'Atividade iniciada'),
  ('activity_completed','activity',NULL,'Atividade concluída'),
  ('activity_abandoned','activity',NULL,'Atividade interrompida'),
  ('audio_play','audio',NULL,'Áudio reproduzido'),
  ('audio_pause','audio',NULL,'Áudio pausado'),
  ('audio_stop','audio',NULL,'Áudio parado'),
  ('audio_completed','audio',NULL,'Áudio concluído'),
  ('now_button_used','now_button',NULL,'Uso do Botão do Agora'),
  ('now_button_completed','now_button',NULL,'Botão do Agora concluído'),
  ('transitional_pause_started','transitional_pause',NULL,'Pausa Transicional iniciada'),
  ('transitional_pause_completed','transitional_pause',NULL,'Pausa Transicional concluída'),
  ('assistant_access_attempt','assistant',NULL,'Tentativa de acesso ao assistente'),
  ('assistant_conversation_started','assistant',NULL,'Conversa iniciada'),
  ('assistant_conversation_ended','assistant',NULL,'Conversa encerrada'),
  ('assistant_message','assistant',NULL,'Mensagem no assistente'),
  ('plans_viewed','plans',NULL,'Visualizou planos'),
  ('plan_plus_viewed','plans','plus','Visualizou Plus'),
  ('plan_premium_viewed','plans','premium','Visualizou Premium'),
  ('checkout_started','plans',NULL,'Checkout iniciado'),
  ('checkout_completed','plans',NULL,'Checkout concluído'),
  ('plan_upgraded','plans',NULL,'Upgrade de plano'),
  ('plan_downgraded','plans',NULL,'Downgrade de plano'),
  ('subscription_canceled','plans',NULL,'Cancelamento'),
  ('subscription_renewed','plans',NULL,'Renovação'),
  ('payment_failed','plans',NULL,'Falha no pagamento'),
  ('challenge_started','challenge',NULL,'Desafio iniciado (futuro)'),
  ('challenge_day_completed','challenge',NULL,'Dia do desafio concluído (futuro)'),
  ('challenge_completed','challenge',NULL,'Desafio concluído (futuro)'),
  ('reward_unlocked','challenge',NULL,'Recompensa desbloqueada (futuro)'),
  ('reward_claimed','challenge',NULL,'Recompensa resgatada (futuro)');

-- ============ USER SESSIONS ============
CREATE TABLE public.user_sessions (
  id text PRIMARY KEY,
  user_id uuid NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  duration_seconds integer NOT NULL DEFAULT 0,
  platform text NOT NULL DEFAULT 'web',
  app_version text,
  timezone text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.user_sessions TO authenticated;
GRANT ALL ON public.user_sessions TO service_role;
ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own sessions" ON public.user_sessions
  FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins read all sessions" ON public.user_sessions
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE INDEX idx_user_sessions_user ON public.user_sessions (user_id);
CREATE INDEX idx_user_sessions_started ON public.user_sessions (started_at DESC);

CREATE TRIGGER trg_user_sessions_updated
  BEFORE UPDATE ON public.user_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============ USER STATISTICS ============
CREATE TABLE public.user_statistics (
  user_id uuid PRIMARY KEY,
  first_login timestamptz,
  last_login timestamptz,
  total_sessions integer NOT NULL DEFAULT 0,
  total_session_time integer NOT NULL DEFAULT 0,
  total_activities integer NOT NULL DEFAULT 0,
  completed_activities integer NOT NULL DEFAULT 0,
  favorite_category text,
  favorite_subcategory text,
  favorite_hour smallint,
  favorite_day_of_week smallint,
  current_streak integer NOT NULL DEFAULT 0,
  longest_streak integer NOT NULL DEFAULT 0,
  plan text NOT NULL DEFAULT 'free',
  language text,
  last_activity_at timestamptz,
  days_since_last_activity integer NOT NULL DEFAULT 0,
  inactive_user boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.user_statistics TO authenticated;
GRANT ALL ON public.user_statistics TO service_role;
ALTER TABLE public.user_statistics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own statistics" ON public.user_statistics
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Admins read all statistics" ON public.user_statistics
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE INDEX idx_user_statistics_inactive ON public.user_statistics (inactive_user, days_since_last_activity DESC);
CREATE INDEX idx_user_statistics_last_activity ON public.user_statistics (last_activity_at DESC);

-- ============ INCREMENTAL STATS TRIGGER ============
CREATE OR REPLACE FUNCTION public.apply_event_to_statistics()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  prev_day date;
  new_day date;
  streak int;
BEGIN
  IF NEW.user_id IS NULL THEN RETURN NEW; END IF;

  INSERT INTO public.user_statistics (user_id) VALUES (NEW.user_id)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT (last_activity_at AT TIME ZONE 'UTC')::date, current_streak
    INTO prev_day, streak
  FROM public.user_statistics WHERE user_id = NEW.user_id;

  new_day := (NEW.occurred_at AT TIME ZONE 'UTC')::date;

  IF prev_day IS NULL THEN
    streak := 1;
  ELSIF new_day = prev_day THEN
    streak := GREATEST(COALESCE(streak, 1), 1);
  ELSIF new_day = prev_day + 1 THEN
    streak := COALESCE(streak, 0) + 1;
  ELSIF new_day > prev_day THEN
    streak := 1;
  END IF;

  UPDATE public.user_statistics s SET
    first_login = LEAST(COALESCE(s.first_login, NEW.occurred_at), NEW.occurred_at),
    last_login = CASE WHEN NEW.event_name = 'login'
                        THEN GREATEST(COALESCE(s.last_login, NEW.occurred_at), NEW.occurred_at)
                      ELSE s.last_login END,
    total_sessions = s.total_sessions + CASE WHEN NEW.event_name = 'session_started' THEN 1 ELSE 0 END,
    total_session_time = s.total_session_time
      + CASE WHEN NEW.event_name = 'session_ended'
             THEN COALESCE((NEW.metadata->>'duration_seconds')::int, 0) ELSE 0 END,
    total_activities = s.total_activities + CASE WHEN NEW.event_name = 'activity_started' THEN 1 ELSE 0 END,
    completed_activities = s.completed_activities + CASE WHEN NEW.event_name = 'activity_completed' THEN 1 ELSE 0 END,
    language = COALESCE(NULLIF(NEW.metadata->>'language',''), s.language),
    plan = COALESCE(NULLIF(NEW.metadata->>'plan',''), s.plan),
    current_streak = streak,
    longest_streak = GREATEST(s.longest_streak, streak),
    last_activity_at = GREATEST(COALESCE(s.last_activity_at, NEW.occurred_at), NEW.occurred_at),
    days_since_last_activity = 0,
    inactive_user = false,
    updated_at = now()
  WHERE s.user_id = NEW.user_id;

  RETURN NEW;
END; $$;

CREATE TRIGGER trg_event_logs_statistics
  AFTER INSERT ON public.event_logs
  FOR EACH ROW EXECUTE FUNCTION public.apply_event_to_statistics();

-- ============ FULL RECALC (favorites, inactivity) ============
CREATE OR REPLACE FUNCTION public.refresh_user_statistics()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  INSERT INTO public.user_statistics (user_id)
  SELECT p.id FROM public.profiles p
  ON CONFLICT (user_id) DO NOTHING;

  UPDATE public.user_statistics s SET
    favorite_category = f.category,
    favorite_subcategory = f.subcategory,
    favorite_hour = f.hour,
    favorite_day_of_week = f.dow,
    updated_at = now()
  FROM (
    SELECT e.user_id,
      (SELECT metadata->>'category' FROM public.event_logs x
        WHERE x.user_id = e.user_id AND x.metadata->>'category' IS NOT NULL
        GROUP BY x.metadata->>'category' ORDER BY count(*) DESC LIMIT 1) AS category,
      (SELECT metadata->>'subcategory' FROM public.event_logs x
        WHERE x.user_id = e.user_id AND x.metadata->>'subcategory' IS NOT NULL
        GROUP BY x.metadata->>'subcategory' ORDER BY count(*) DESC LIMIT 1) AS subcategory,
      (SELECT EXTRACT(hour FROM x.occurred_at)::smallint FROM public.event_logs x
        WHERE x.user_id = e.user_id
        GROUP BY EXTRACT(hour FROM x.occurred_at) ORDER BY count(*) DESC LIMIT 1) AS hour,
      (SELECT EXTRACT(dow FROM x.occurred_at)::smallint FROM public.event_logs x
        WHERE x.user_id = e.user_id
        GROUP BY EXTRACT(dow FROM x.occurred_at) ORDER BY count(*) DESC LIMIT 1) AS dow
    FROM public.event_logs e GROUP BY e.user_id
  ) f
  WHERE s.user_id = f.user_id;

  UPDATE public.user_statistics s SET
    plan = COALESCE(sub.plan_code, 'free'),
    updated_at = now()
  FROM public.subscriptions sub
  WHERE sub.user_id = s.user_id;

  UPDATE public.user_statistics s SET
    days_since_last_activity = GREATEST(0, (now()::date - (s.last_activity_at AT TIME ZONE 'UTC')::date)),
    inactive_user = (now()::date - (s.last_activity_at AT TIME ZONE 'UTC')::date) >= 7,
    updated_at = now()
  WHERE s.last_activity_at IS NOT NULL;
END; $$;

REVOKE ALL ON FUNCTION public.refresh_user_statistics() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_user_statistics() TO service_role;

-- ============ ENRICHED VIEW FOR ANALYTICS ============
CREATE OR REPLACE VIEW public.event_logs_enriched
WITH (security_invoker = true) AS
SELECT
  e.*,
  p.gender,
  p.age,
  p.full_name,
  p.email,
  p.created_at AS user_created_at,
  COALESCE(sub.plan_code, 'free') AS plan_code,
  COALESCE(sub.status, 'inactive') AS plan_status
FROM public.event_logs e
LEFT JOIN public.profiles p ON p.id = e.user_id
LEFT JOIN public.subscriptions sub ON sub.user_id = e.user_id;

GRANT SELECT ON public.event_logs_enriched TO authenticated;
GRANT ALL ON public.event_logs_enriched TO service_role;
