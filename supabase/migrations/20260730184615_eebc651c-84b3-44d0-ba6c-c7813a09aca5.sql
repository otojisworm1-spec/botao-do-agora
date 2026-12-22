ALTER TABLE public.activity_items
  ADD COLUMN IF NOT EXISTS accent text,
  ADD COLUMN IF NOT EXISTS speed numeric,
  ADD COLUMN IF NOT EXISTS sentence_pause_ms integer;

UPDATE public.activity_items
SET accent = CASE WHEN language LIKE 'pt%' THEN 'br' ELSE 'us' END
WHERE accent IS NULL;