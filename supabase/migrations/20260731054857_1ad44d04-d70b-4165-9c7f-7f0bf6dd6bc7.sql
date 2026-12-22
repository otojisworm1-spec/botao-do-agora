ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS first_name text,
  ADD COLUMN IF NOT EXISTS last_name text,
  ADD COLUMN IF NOT EXISTS username text,
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS age integer,
  ADD COLUMN IF NOT EXISTS gender text;

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_gender_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_gender_check
  CHECK (gender IS NULL OR gender IN ('masculino','feminino','outro','nao_informar'));

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_age_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_age_check
  CHECK (age IS NULL OR (age >= 0 AND age <= 120));

CREATE INDEX IF NOT EXISTS profiles_username_idx ON public.profiles (username);

UPDATE public.profiles p
SET first_name = COALESCE(p.first_name, NULLIF(split_part(COALESCE(p.full_name,''), ' ', 1), '')),
    username   = COALESCE(p.username,   NULLIF(split_part(COALESCE(p.full_name,''), ' ', 1), ''))
WHERE p.first_name IS NULL OR p.username IS NULL;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_first text;
  v_last text;
  v_full text;
  v_age int;
  v_gender text;
BEGIN
  v_first := NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'first_name', split_part(COALESCE(NEW.raw_user_meta_data->>'full_name',''), ' ', 1))), '');
  v_last  := NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'last_name', '')), '');
  v_full  := NULLIF(trim(COALESCE(v_first,'') || ' ' || COALESCE(v_last,'')), '');
  IF v_full IS NULL THEN
    v_full := COALESCE(NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'full_name','')),''), NEW.email);
  END IF;
  BEGIN
    v_age := NULLIF(NEW.raw_user_meta_data->>'age','')::int;
  EXCEPTION WHEN others THEN v_age := NULL;
  END;
  v_gender := NULLIF(NEW.raw_user_meta_data->>'gender','');
  IF v_gender IS NOT NULL AND v_gender NOT IN ('masculino','feminino','outro','nao_informar') THEN
    v_gender := NULL;
  END IF;
  IF v_age IS NOT NULL AND (v_age < 0 OR v_age > 120) THEN v_age := NULL; END IF;

  INSERT INTO public.profiles(id, full_name, first_name, last_name, username, email, age, gender, phone)
  VALUES (
    NEW.id, v_full, v_first, v_last,
    COALESCE(v_first, split_part(COALESCE(v_full,''), ' ', 1)),
    NEW.email, v_age, v_gender,
    NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'phone','')), '')
  )
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    first_name = EXCLUDED.first_name,
    last_name = EXCLUDED.last_name,
    username = EXCLUDED.username,
    email = EXCLUDED.email,
    age = EXCLUDED.age,
    gender = EXCLUDED.gender,
    phone = COALESCE(EXCLUDED.phone, public.profiles.phone);

  INSERT INTO public.user_roles(user_id, role) VALUES (NEW.id, 'user') ON CONFLICT DO NOTHING;
  INSERT INTO public.subscriptions(user_id, plan_code, status) VALUES (NEW.id, 'free', 'active') ON CONFLICT DO NOTHING;
  RETURN NEW;
END; $function$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();