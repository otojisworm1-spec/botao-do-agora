-- profiles flag
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS first_challenge_completed boolean NOT NULL DEFAULT false;

-- catalog -------------------------------------------------------------
CREATE TABLE public.challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  duration_days integer NOT NULL DEFAULT 7,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.challenges TO authenticated;
GRANT ALL ON public.challenges TO service_role;
ALTER TABLE public.challenges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "challenges readable" ON public.challenges FOR SELECT TO authenticated USING (true);
CREATE POLICY "challenges admin" ON public.challenges FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.challenge_days (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_id uuid NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  day_number integer NOT NULL,
  title text NOT NULL,
  flow_id uuid REFERENCES public.activity_flows(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (challenge_id, day_number)
);
GRANT SELECT ON public.challenge_days TO authenticated;
GRANT ALL ON public.challenge_days TO service_role;
ALTER TABLE public.challenge_days ENABLE ROW LEVEL SECURITY;
CREATE POLICY "challenge_days readable" ON public.challenge_days FOR SELECT TO authenticated USING (true);
CREATE POLICY "challenge_days admin" ON public.challenge_days FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- participation --------------------------------------------------------
CREATE TABLE public.user_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  challenge_id uuid NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  source text NOT NULL DEFAULT 'menu',
  status text NOT NULL DEFAULT 'active',
  current_day integer NOT NULL DEFAULT 1,
  last_completed_day integer,
  last_completed_date date,
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, challenge_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_challenges TO authenticated;
GRANT ALL ON public.user_challenges TO service_role;
ALTER TABLE public.user_challenges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own user_challenges" ON public.user_challenges FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "admin read user_challenges" ON public.user_challenges FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.user_challenge_days (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_challenge_id uuid NOT NULL REFERENCES public.user_challenges(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  day_number integer NOT NULL,
  local_date date NOT NULL,
  completed_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_challenge_id, day_number)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_challenge_days TO authenticated;
GRANT ALL ON public.user_challenge_days TO service_role;
ALTER TABLE public.user_challenge_days ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own user_challenge_days" ON public.user_challenge_days FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "admin read user_challenge_days" ON public.user_challenge_days FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.challenge_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  challenge_id uuid NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  shown_count integer NOT NULL DEFAULT 0,
  last_shown_at timestamptz,
  accepted_at timestamptz,
  declined_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, challenge_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.challenge_invites TO authenticated;
GRANT ALL ON public.challenge_invites TO service_role;
ALTER TABLE public.challenge_invites ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own challenge_invites" ON public.challenge_invites FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "admin read challenge_invites" ON public.challenge_invites FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- rewards --------------------------------------------------------------
CREATE TABLE public.rewards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  type text NOT NULL DEFAULT 'discounted_plan',
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.rewards TO authenticated;
GRANT ALL ON public.rewards TO service_role;
ALTER TABLE public.rewards ENABLE ROW LEVEL SECURITY;
CREATE POLICY "rewards readable" ON public.rewards FOR SELECT TO authenticated USING (true);
CREATE POLICY "rewards admin" ON public.rewards FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.user_rewards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reward_id uuid NOT NULL REFERENCES public.rewards(id) ON DELETE CASCADE,
  source_challenge_id uuid REFERENCES public.challenges(id) ON DELETE SET NULL,
  unlocked_at timestamptz NOT NULL DEFAULT now(),
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, reward_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_rewards TO authenticated;
GRANT ALL ON public.user_rewards TO service_role;
ALTER TABLE public.user_rewards ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own user_rewards" ON public.user_rewards FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "admin read user_rewards" ON public.user_rewards FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- updated_at triggers ---------------------------------------------------
CREATE TRIGGER trg_challenges_updated BEFORE UPDATE ON public.challenges
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_challenge_days_updated BEFORE UPDATE ON public.challenge_days
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_user_challenges_updated BEFORE UPDATE ON public.user_challenges
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_challenge_invites_updated BEFORE UPDATE ON public.challenge_invites
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_rewards_updated BEFORE UPDATE ON public.rewards
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_user_rewards_updated BEFORE UPDATE ON public.user_rewards
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- seed ------------------------------------------------------------------
INSERT INTO public.activity_categories (code, label, icon, sort_order, is_public, is_clickable)
VALUES ('desafios', 'Desafios', 'target', 90, false, false)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.challenges (slug, name, description, duration_days, is_active, sort_order)
VALUES (
  'desafio-7-dias',
  'Desafio de 7 Dias para Regulação Emocional',
  'Sete dias, uma missão por dia, para treinar sua regulação emocional com calma e constância.',
  7, true, 0
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.activity_flows (slug, name, category_code, is_active, is_premium, required_plan, sort_order)
SELECT 'desafio-7-dias-dia-' || d, 'Desafio 7 Dias — Dia ' || d, 'desafios', true, false, 'free', d
FROM generate_series(1, 7) AS d
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.challenge_days (challenge_id, day_number, title, flow_id)
SELECT c.id, d, 'Missão do Dia ' || d, f.id
FROM public.challenges c
CROSS JOIN generate_series(1, 7) AS d
JOIN public.activity_flows f ON f.slug = 'desafio-7-dias-dia-' || d
WHERE c.slug = 'desafio-7-dias'
ON CONFLICT (challenge_id, day_number) DO NOTHING;

INSERT INTO public.menu_system_items (key, label, icon, sort_order, is_visible, is_clickable, requires_premium, required_plan)
VALUES ('desafio_7_dias', '🎯 Desafio de 7 Dias', 'target', 5, true, true, false, 'free')
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.rewards (code, name, type, config, is_active)
VALUES (
  'oferta_especial_plus',
  'Oferta Especial Plus',
  'discounted_plan',
  '{"plan":"plus","promo_price_cents":990,"renewal_price_cents":2990}'::jsonb,
  true
) ON CONFLICT (code) DO NOTHING;