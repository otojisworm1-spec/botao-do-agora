
-- Conversation summary per user (only the rolling summary, never full history)
CREATE TABLE public.assistant_summaries (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  summary TEXT NOT NULL DEFAULT '',
  behavioral_summary TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.assistant_summaries TO authenticated;
GRANT ALL ON public.assistant_summaries TO service_role;
ALTER TABLE public.assistant_summaries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own summary read" ON public.assistant_summaries FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own summary write" ON public.assistant_summaries FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Daily usage tracking (seconds used per Brasília day)
CREATE TABLE public.assistant_usage (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  day_br DATE NOT NULL,
  seconds_used INTEGER NOT NULL DEFAULT 0,
  message_count INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, day_br)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.assistant_usage TO authenticated;
GRANT ALL ON public.assistant_usage TO service_role;
ALTER TABLE public.assistant_usage ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own usage read" ON public.assistant_usage FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own usage write" ON public.assistant_usage FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Behavioral logs (structured events, never raw conversations)
CREATE TABLE public.logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  category TEXT,
  time_pattern TEXT,
  description TEXT,
  recommended_activity TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX logs_user_created_idx ON public.logs(user_id, created_at DESC);
GRANT SELECT, INSERT ON public.logs TO authenticated;
GRANT ALL ON public.logs TO service_role;
ALTER TABLE public.logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own logs read" ON public.logs FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own logs insert" ON public.logs FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
