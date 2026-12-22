import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Single write path for every event in the app.
 * Screens never insert into the database directly — they call
 * `trackEvent()` from `@/lib/analytics`, which batches into this function.
 */

const eventSchema = z.object({
  event_name: z.string().min(1).max(80),
  event_category: z.string().min(1).max(60).default("general"),
  event_subcategory: z.string().max(60).nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).default({}),
  platform: z.string().max(20).default("web"),
  app_version: z.string().max(30).nullable().optional(),
  timezone: z.string().max(60).nullable().optional(),
  country: z.string().max(8).nullable().optional(),
  session_id: z.string().max(60).nullable().optional(),
  occurred_at: z.string().datetime().optional(),
});

const batchSchema = z.object({ events: z.array(eventSchema).min(1).max(50) });

export const trackEvents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => batchSchema.parse(raw))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const rows = data.events.map((e) => ({
      user_id: userId,
      session_id: e.session_id ?? null,
      event_name: e.event_name,
      event_category: e.event_category,
      event_subcategory: e.event_subcategory ?? null,
      metadata: e.metadata ?? {},
      platform: e.platform ?? "web",
      app_version: e.app_version ?? null,
      timezone: e.timezone ?? null,
      country: e.country ?? null,
      occurred_at: e.occurred_at ?? new Date().toISOString(),
    }));

    const { error } = await supabase.from("event_logs").insert(rows as never);
    if (error) {
      // Tracking must never break a user flow.
      console.error("[analytics] insert failed", error.message);
      return { ok: false as const };
    }
    return { ok: true as const, count: rows.length };
  });

const sessionSchema = z.object({
  session_id: z.string().min(1).max(60),
  platform: z.string().max(20).default("web"),
  app_version: z.string().max(30).nullable().optional(),
  timezone: z.string().max(60).nullable().optional(),
  duration_seconds: z.number().int().min(0).max(86_400).optional(),
  ended: z.boolean().optional(),
});

export const upsertSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => sessionSchema.parse(raw))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (data.ended) {
      await supabase
        .from("user_sessions")
        .update({
          ended_at: new Date().toISOString(),
          duration_seconds: data.duration_seconds ?? 0,
        })
        .eq("id", data.session_id)
        .eq("user_id", userId);
      return { ok: true as const };
    }

    await supabase.from("user_sessions").upsert(
      {
        id: data.session_id,
        user_id: userId,
        platform: data.platform ?? "web",
        app_version: data.app_version ?? null,
        timezone: data.timezone ?? null,
      },
      { onConflict: "id" },
    );
    return { ok: true as const };
  });

/** Read-only: the signed-in user's own summary row. */
export const getMyStatistics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("user_statistics")
      .select("*")
      .eq("user_id", context.userId)
      .maybeSingle();
    return { statistics: data ?? null };
  });
