-- 1. Email settings (single row)
CREATE TABLE public.email_settings (
  id boolean NOT NULL DEFAULT true PRIMARY KEY,
  sender_name text NOT NULL DEFAULT 'Botão do Agora',
  sender_email text NOT NULL DEFAULT 'app@botaodoagora.com',
  support_email text NOT NULL DEFAULT 'app@botaodoagora.com',
  reply_to_email text NOT NULL DEFAULT 'app@botaodoagora.com',
  app_url text NOT NULL DEFAULT 'https://botaodoagora.com',
  privacy_url text NOT NULL DEFAULT 'https://botaodoagora.com/privacidade',
  support_url text NOT NULL DEFAULT 'https://botaodoagora.com/suporte',
  logo_url text,
  brand_color text NOT NULL DEFAULT '#22B8CF',
  company_line text NOT NULL DEFAULT 'Produto licenciado por R Raulino Ltda. — CNPJ 63.409.695/0001-80.',
  support_hours text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT email_settings_singleton CHECK (id)
);

GRANT SELECT ON public.email_settings TO authenticated;
GRANT ALL ON public.email_settings TO service_role;
ALTER TABLE public.email_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "email_settings_read_authenticated" ON public.email_settings
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "email_settings_admin_write" ON public.email_settings
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER email_settings_set_updated_at
  BEFORE UPDATE ON public.email_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.email_settings (id) VALUES (true) ON CONFLICT DO NOTHING;

-- 2. Email logs
CREATE TABLE public.email_logs (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid,
  email_type text NOT NULL,
  recipient_email text NOT NULL,
  idempotency_key text UNIQUE,
  provider_message_id text,
  status text NOT NULL DEFAULT 'pending',
  error_message text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  scheduled_for timestamptz,
  sent_at timestamptz,
  delivered_at timestamptz,
  opened_at timestamptz,
  clicked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX email_logs_user_idx ON public.email_logs (user_id, created_at DESC);
CREATE INDEX email_logs_type_idx ON public.email_logs (email_type, created_at DESC);

GRANT SELECT ON public.email_logs TO authenticated;
GRANT ALL ON public.email_logs TO service_role;
ALTER TABLE public.email_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "email_logs_own_read" ON public.email_logs
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "email_logs_admin_read" ON public.email_logs
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER email_logs_set_updated_at
  BEFORE UPDATE ON public.email_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. Profile preferences and reengagement cycle
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS transactional_emails_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS engagement_emails_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS engagement_email_consent_at timestamptz,
  ADD COLUMN IF NOT EXISTS engagement_email_unsubscribed_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_reengagement_email_stage integer,
  ADD COLUMN IF NOT EXISTS last_reengagement_email_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS welcome_email_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS plus_offer_eligible_until timestamptz;