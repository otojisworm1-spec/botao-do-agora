
REVOKE ALL ON FUNCTION public.apply_event_to_statistics() FROM public, anon, authenticated;

-- Overview
CREATE OR REPLACE FUNCTION public.analytics_overview(
  p_from timestamptz DEFAULT now() - interval '30 days',
  p_to timestamptz DEFAULT now(),
  p_plan text DEFAULT NULL,
  p_language text DEFAULT NULL,
  p_platform text DEFAULT NULL,
  p_gender text DEFAULT NULL,
  p_age_min int DEFAULT NULL,
  p_age_max int DEFAULT NULL,
  p_country text DEFAULT NULL
) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path TO 'public' AS $$
  WITH e AS (
    SELECT * FROM public.event_logs_enriched
    WHERE occurred_at BETWEEN p_from AND p_to
      AND (p_plan IS NULL OR plan_code = p_plan)
      AND (p_language IS NULL OR metadata->>'language' = p_language)
      AND (p_platform IS NULL OR platform = p_platform)
      AND (p_gender IS NULL OR gender = p_gender)
      AND (p_age_min IS NULL OR age >= p_age_min)
      AND (p_age_max IS NULL OR age <= p_age_max)
      AND (p_country IS NULL OR country = p_country)
  )
  SELECT jsonb_build_object(
    'total_users', (SELECT count(*) FROM public.profiles),
    'new_signups', (SELECT count(*) FROM public.profiles WHERE created_at BETWEEN p_from AND p_to),
    'active_today', (SELECT count(DISTINCT user_id) FROM public.event_logs WHERE occurred_at >= now() - interval '1 day'),
    'active_week', (SELECT count(DISTINCT user_id) FROM public.event_logs WHERE occurred_at >= now() - interval '7 days'),
    'active_month', (SELECT count(DISTINCT user_id) FROM public.event_logs WHERE occurred_at >= now() - interval '30 days'),
    'plan_free', (SELECT count(*) FROM public.profiles p WHERE COALESCE((SELECT s.plan_code FROM public.subscriptions s WHERE s.user_id = p.id AND s.status IN ('active','trialing')), 'free') = 'free'),
    'plan_plus', (SELECT count(*) FROM public.subscriptions WHERE plan_code = 'plus' AND status IN ('active','trialing')),
    'plan_premium', (SELECT count(*) FROM public.subscriptions WHERE plan_code IN ('premium','pro') AND status IN ('active','trialing')),
    'sessions_today', (SELECT count(*) FROM e WHERE event_name = 'session_started' AND occurred_at >= now() - interval '1 day'),
    'sessions_period', (SELECT count(*) FROM e WHERE event_name = 'session_started'),
    'avg_session_seconds', (SELECT COALESCE(round(avg((metadata->>'duration_seconds')::numeric)), 0) FROM e WHERE event_name = 'session_ended' AND metadata ? 'duration_seconds'),
    'activities_started', (SELECT count(*) FROM e WHERE event_name = 'activity_started'),
    'activities_completed', (SELECT count(*) FROM e WHERE event_name = 'activity_completed'),
    'daily', (SELECT COALESCE(jsonb_agg(d ORDER BY d->>'day'), '[]'::jsonb) FROM (
        SELECT jsonb_build_object(
          'day', to_char(date_trunc('day', occurred_at), 'YYYY-MM-DD'),
          'events', count(*),
          'users', count(DISTINCT user_id)
        ) AS d
        FROM e GROUP BY date_trunc('day', occurred_at)
      ) x)
  );
$$;

-- Activity usage
CREATE OR REPLACE FUNCTION public.analytics_activity_usage(
  p_from timestamptz DEFAULT now() - interval '30 days',
  p_to timestamptz DEFAULT now(),
  p_plan text DEFAULT NULL,
  p_language text DEFAULT NULL,
  p_platform text DEFAULT NULL,
  p_gender text DEFAULT NULL,
  p_age_min int DEFAULT NULL,
  p_age_max int DEFAULT NULL,
  p_country text DEFAULT NULL
) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path TO 'public' AS $$
  WITH e AS (
    SELECT * FROM public.event_logs_enriched
    WHERE occurred_at BETWEEN p_from AND p_to
      AND event_category IN ('activity','now_button','transitional_pause')
      AND (p_plan IS NULL OR plan_code = p_plan)
      AND (p_language IS NULL OR metadata->>'language' = p_language)
      AND (p_platform IS NULL OR platform = p_platform)
      AND (p_gender IS NULL OR gender = p_gender)
      AND (p_age_min IS NULL OR age >= p_age_min)
      AND (p_age_max IS NULL OR age <= p_age_max)
      AND (p_country IS NULL OR country = p_country)
  )
  SELECT jsonb_build_object(
    'categories', (SELECT COALESCE(jsonb_agg(r), '[]'::jsonb) FROM (
      SELECT jsonb_build_object('name', COALESCE(metadata->>'category','(sem categoria)'), 'count', count(*)) AS r
      FROM e WHERE event_name IN ('activity_started','category_opened')
      GROUP BY COALESCE(metadata->>'category','(sem categoria)') ORDER BY count(*) DESC LIMIT 20) x),
    'subcategories', (SELECT COALESCE(jsonb_agg(r), '[]'::jsonb) FROM (
      SELECT jsonb_build_object('name', metadata->>'subcategory', 'count', count(*)) AS r
      FROM e WHERE metadata->>'subcategory' IS NOT NULL
      GROUP BY metadata->>'subcategory' ORDER BY count(*) DESC LIMIT 20) x),
    'activities', (SELECT COALESCE(jsonb_agg(r), '[]'::jsonb) FROM (
      SELECT jsonb_build_object(
        'name', COALESCE(metadata->>'activity_name', metadata->>'activity_id'),
        'started', count(*) FILTER (WHERE event_name = 'activity_started'),
        'completed', count(*) FILTER (WHERE event_name = 'activity_completed'),
        'avg_seconds', COALESCE(round(avg((metadata->>'duration_seconds')::numeric) FILTER (WHERE metadata ? 'duration_seconds')), 0)
      ) AS r
      FROM e WHERE COALESCE(metadata->>'activity_name', metadata->>'activity_id') IS NOT NULL
      GROUP BY COALESCE(metadata->>'activity_name', metadata->>'activity_id')
      ORDER BY count(*) DESC LIMIT 25) x),
    'started', (SELECT count(*) FROM e WHERE event_name = 'activity_started'),
    'completed', (SELECT count(*) FROM e WHERE event_name = 'activity_completed'),
    'abandoned', (SELECT count(*) FROM e WHERE event_name = 'activity_abandoned'),
    'avg_seconds', (SELECT COALESCE(round(avg((metadata->>'duration_seconds')::numeric)), 0) FROM e WHERE event_name = 'activity_completed' AND metadata ? 'duration_seconds'),
    'voice_usage', (SELECT COALESCE(jsonb_agg(r), '[]'::jsonb) FROM (
      SELECT jsonb_build_object('name', metadata->>'voice', 'count', count(*)) AS r
      FROM e WHERE metadata->>'voice' IS NOT NULL GROUP BY metadata->>'voice') x),
    'language_usage', (SELECT COALESCE(jsonb_agg(r), '[]'::jsonb) FROM (
      SELECT jsonb_build_object('name', metadata->>'language', 'count', count(*)) AS r
      FROM e WHERE metadata->>'language' IS NOT NULL GROUP BY metadata->>'language') x)
  );
$$;

-- Heatmap
CREATE OR REPLACE FUNCTION public.analytics_heatmap(
  p_from timestamptz DEFAULT now() - interval '30 days',
  p_to timestamptz DEFAULT now(),
  p_plan text DEFAULT NULL,
  p_language text DEFAULT NULL,
  p_platform text DEFAULT NULL,
  p_gender text DEFAULT NULL,
  p_age_min int DEFAULT NULL,
  p_age_max int DEFAULT NULL,
  p_country text DEFAULT NULL
) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path TO 'public' AS $$
  SELECT COALESCE(jsonb_agg(jsonb_build_object('dow', dow, 'hour', hour, 'count', c)), '[]'::jsonb)
  FROM (
    SELECT EXTRACT(dow FROM occurred_at)::int AS dow,
           EXTRACT(hour FROM occurred_at)::int AS hour,
           count(*) AS c
    FROM public.event_logs_enriched
    WHERE occurred_at BETWEEN p_from AND p_to
      AND (p_plan IS NULL OR plan_code = p_plan)
      AND (p_language IS NULL OR metadata->>'language' = p_language)
      AND (p_platform IS NULL OR platform = p_platform)
      AND (p_gender IS NULL OR gender = p_gender)
      AND (p_age_min IS NULL OR age >= p_age_min)
      AND (p_age_max IS NULL OR age <= p_age_max)
      AND (p_country IS NULL OR country = p_country)
    GROUP BY 1, 2
  ) x;
$$;

-- Plans
CREATE OR REPLACE FUNCTION public.analytics_plans(
  p_from timestamptz DEFAULT now() - interval '30 days',
  p_to timestamptz DEFAULT now()
) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path TO 'public' AS $$
  WITH e AS (
    SELECT * FROM public.event_logs
    WHERE occurred_at BETWEEN p_from AND p_to AND event_category = 'plans'
  )
  SELECT jsonb_build_object(
    'plans_viewed', (SELECT count(*) FROM e WHERE event_name = 'plans_viewed'),
    'plus_viewed', (SELECT count(*) FROM e WHERE event_name = 'plan_plus_viewed'),
    'premium_viewed', (SELECT count(*) FROM e WHERE event_name = 'plan_premium_viewed'),
    'checkout_started', (SELECT count(*) FROM e WHERE event_name = 'checkout_started'),
    'checkout_completed', (SELECT count(*) FROM e WHERE event_name = 'checkout_completed'),
    'free_to_plus', (SELECT count(*) FROM e WHERE event_name = 'plan_upgraded' AND metadata->>'from' = 'free' AND metadata->>'to' = 'plus'),
    'free_to_premium', (SELECT count(*) FROM e WHERE event_name = 'plan_upgraded' AND metadata->>'from' = 'free' AND metadata->>'to' = 'premium'),
    'plus_to_premium', (SELECT count(*) FROM e WHERE event_name = 'plan_upgraded' AND metadata->>'from' = 'plus' AND metadata->>'to' = 'premium'),
    'downgrades', (SELECT count(*) FROM e WHERE event_name = 'plan_downgraded'),
    'cancellations', (SELECT count(*) FROM e WHERE event_name = 'subscription_canceled'),
    'renewals', (SELECT count(*) FROM e WHERE event_name = 'subscription_renewed'),
    'payment_failures', (SELECT count(*) FROM e WHERE event_name = 'payment_failed'),
    'mrr_cents', (SELECT COALESCE(sum(CASE WHEN plan_code = 'plus' THEN 2990 WHEN plan_code IN ('premium','pro') THEN 3990 ELSE 0 END), 0)
                  FROM public.subscriptions WHERE status IN ('active','trialing')),
    'active_subscriptions', (SELECT count(*) FROM public.subscriptions WHERE status IN ('active','trialing') AND plan_code <> 'free')
  );
$$;

-- Assistant
CREATE OR REPLACE FUNCTION public.analytics_assistant(
  p_from timestamptz DEFAULT now() - interval '30 days',
  p_to timestamptz DEFAULT now()
) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path TO 'public' AS $$
  WITH e AS (
    SELECT * FROM public.event_logs
    WHERE occurred_at BETWEEN p_from AND p_to AND event_category = 'assistant'
  )
  SELECT jsonb_build_object(
    'access_attempts', (SELECT count(*) FROM e WHERE event_name = 'assistant_access_attempt'),
    'conversations', (SELECT count(*) FROM e WHERE event_name = 'assistant_conversation_started'),
    'avg_seconds', (SELECT COALESCE(round(avg((metadata->>'duration_seconds')::numeric)), 0) FROM e WHERE event_name = 'assistant_conversation_ended' AND metadata ? 'duration_seconds'),
    'avg_messages', (SELECT COALESCE(round(avg((metadata->>'message_count')::numeric), 1), 0) FROM e WHERE event_name = 'assistant_conversation_ended' AND metadata ? 'message_count'),
    'total_messages', (SELECT count(*) FROM e WHERE event_name = 'assistant_message'),
    'total_tokens', (SELECT COALESCE(sum((metadata->>'tokens')::numeric), 0) FROM e WHERE metadata ? 'tokens'),
    'languages', (SELECT COALESCE(jsonb_agg(r), '[]'::jsonb) FROM (
      SELECT jsonb_build_object('name', metadata->>'language', 'count', count(*)) AS r
      FROM e WHERE metadata->>'language' IS NOT NULL GROUP BY metadata->>'language' ORDER BY count(*) DESC) x),
    'daily', (SELECT COALESCE(jsonb_agg(d ORDER BY d->>'day'), '[]'::jsonb) FROM (
      SELECT jsonb_build_object('day', to_char(date_trunc('day', occurred_at), 'YYYY-MM-DD'), 'count', count(*)) AS d
      FROM e WHERE event_name = 'assistant_message' GROUP BY date_trunc('day', occurred_at)) x)
  );
$$;

-- Inactive users
CREATE OR REPLACE FUNCTION public.analytics_inactive_users(
  p_min_days int DEFAULT 7,
  p_plan text DEFAULT NULL,
  p_limit int DEFAULT 200
) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path TO 'public' AS $$
  SELECT jsonb_build_object(
    'total', (
      SELECT count(*) FROM public.user_statistics s
      WHERE s.last_activity_at IS NOT NULL
        AND (now()::date - (s.last_activity_at AT TIME ZONE 'UTC')::date) >= p_min_days
        AND (p_plan IS NULL OR s.plan = p_plan)
    ),
    'users', (
      SELECT COALESCE(jsonb_agg(r ORDER BY (r->>'days_inactive')::int DESC), '[]'::jsonb) FROM (
        SELECT jsonb_build_object(
          'user_id', s.user_id,
          'name', COALESCE(p.full_name, p.username, p.email),
          'email', p.email,
          'plan', s.plan,
          'last_activity_at', s.last_activity_at,
          'days_inactive', (now()::date - (s.last_activity_at AT TIME ZONE 'UTC')::date),
          'signed_up_at', p.created_at,
          'total_activities', s.total_activities,
          'completed_activities', s.completed_activities
        ) AS r
        FROM public.user_statistics s
        LEFT JOIN public.profiles p ON p.id = s.user_id
        WHERE s.last_activity_at IS NOT NULL
          AND (now()::date - (s.last_activity_at AT TIME ZONE 'UTC')::date) >= p_min_days
          AND (p_plan IS NULL OR s.plan = p_plan)
        ORDER BY s.last_activity_at ASC
        LIMIT p_limit
      ) x
    )
  );
$$;
