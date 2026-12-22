-- 1. Plans catalog
UPDATE public.plans SET name = 'Plus', price_cents = 2990, is_active = true WHERE code = 'plus';

INSERT INTO public.plans (code, name, price_cents, is_active)
VALUES ('premium', 'Premium', 3990, true)
ON CONFLICT (code) DO UPDATE SET name = 'Premium', price_cents = 3990, is_active = true;

UPDATE public.subscriptions SET plan_code = 'premium' WHERE plan_code = 'pro';
UPDATE public.plans SET is_active = false WHERE code = 'pro';

-- 2. required_plan on flows and menu items
ALTER TABLE public.activity_flows
  ADD COLUMN IF NOT EXISTS required_plan text NOT NULL DEFAULT 'free'
  CHECK (required_plan IN ('free','plus','premium'));

ALTER TABLE public.menu_system_items
  ADD COLUMN IF NOT EXISTS required_plan text NOT NULL DEFAULT 'free'
  CHECK (required_plan IN ('free','plus','premium'));

UPDATE public.activity_flows SET required_plan = 'plus' WHERE is_premium = true;
UPDATE public.menu_system_items SET required_plan = 'plus' WHERE requires_premium = true;

-- Voice assistant is Premium-only
UPDATE public.menu_system_items
SET required_plan = 'premium', requires_premium = true
WHERE key ILIKE '%assist%';