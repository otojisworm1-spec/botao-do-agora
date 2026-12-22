ALTER TABLE public.activity_items ADD COLUMN IF NOT EXISTS playback_speed numeric;
UPDATE public.activity_items SET playback_speed = 0.70 WHERE playback_speed IS NULL;