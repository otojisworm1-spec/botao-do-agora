import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Read-only analytics for the admin panel.
 * All aggregation happens in SQL (Supabase is the single source of truth);
 * the panel stores nothing of its own.
 */

type Ctx = { supabase: any; userId: string };

async function assertAdmin(context: Ctx) {
  // Exige papel de admin E sessão com 2FA (aal2). Ver migration 20261221140000_admin_2fa.sql.
  const { data, error } = await context.supabase.rpc("is_admin");
  if (error || !data) throw new Error("Acesso restrito a administradores.");
}

const filtersSchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
  plan: z.string().nullable().optional(),
  language: z.string().nullable().optional(),
  platform: z.string().nullable().optional(),
  gender: z.string().nullable().optional(),
  ageMin: z.number().int().nullable().optional(),
  ageMax: z.number().int().nullable().optional(),
  country: z.string().nullable().optional(),
});

export type AnalyticsFilters = z.infer<typeof filtersSchema>;

function rpcArgs(f: AnalyticsFilters) {
  const to = f.to ?? new Date().toISOString();
  const from = f.from ?? new Date(Date.now() - 30 * 86_400_000).toISOString();
  return {
    p_from: from,
    p_to: to,
    p_plan: f.plan || null,
    p_language: f.language || null,
    p_platform: f.platform || null,
    p_gender: f.gender || null,
    p_age_min: f.ageMin ?? null,
    p_age_max: f.ageMax ?? null,
    p_country: f.country || null,
  };
}

async function callRpc(context: Ctx, name: string, args: Record<string, unknown>) {
  const { data, error } = await context.supabase.rpc(name as never, args as never);
  if (error) throw new Error(error.message);
  return data as any;
}

export const analyticsOverview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => filtersSchema.parse(raw))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    return { overview: await callRpc(context, "analytics_overview", rpcArgs(data)) };
  });

export const analyticsActivityUsage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => filtersSchema.parse(raw))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    return { usage: await callRpc(context, "analytics_activity_usage", rpcArgs(data)) };
  });

export const analyticsHeatmap = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => filtersSchema.parse(raw))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    return { heatmap: await callRpc(context, "analytics_heatmap", rpcArgs(data)) };
  });

export const analyticsPlans = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => filtersSchema.parse(raw))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const args = rpcArgs(data);
    return {
      plans: await callRpc(context, "analytics_plans", { p_from: args.p_from, p_to: args.p_to }),
    };
  });

export const analyticsAssistant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => filtersSchema.parse(raw))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const args = rpcArgs(data);
    return {
      assistant: await callRpc(context, "analytics_assistant", {
        p_from: args.p_from,
        p_to: args.p_to,
      }),
    };
  });

const inactiveSchema = z.object({
  minDays: z.number().int().min(1).max(365).default(7),
  plan: z.string().nullable().optional(),
  limit: z.number().int().min(1).max(500).default(200),
});

export const analyticsInactiveUsers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => inactiveSchema.parse(raw))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    return {
      result: await callRpc(context, "analytics_inactive_users", {
        p_min_days: data.minDays,
        p_plan: data.plan || null,
        p_limit: data.limit,
      }),
    };
  });

/** Latest raw events, for spot-checking the tracking pipeline. */
export const analyticsRecentEvents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ limit: z.number().int().min(1).max(200).default(50) }).parse(raw))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { data: rows, error } = await context.supabase
      .from("event_logs")
      .select("id,event_name,event_category,event_subcategory,platform,metadata,occurred_at,user_id")
      .order("occurred_at", { ascending: false })
      .limit(data.limit);
    if (error) throw new Error(error.message);
    return { events: rows ?? [] };
  });

/** Options for the filter bar, read from real data. */
export const analyticsFilterOptions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const [{ data: langs }, { data: events }] = await Promise.all([
      context.supabase.from("languages").select("code,label").eq("is_active", true),
      context.supabase.from("event_logs").select("platform,country").limit(1000),
    ]);
    const platforms = Array.from(
      new Set((events ?? []).map((e: any) => e.platform).filter(Boolean)),
    ) as string[];
    const countries = Array.from(
      new Set((events ?? []).map((e: any) => e.country).filter(Boolean)),
    ) as string[];
    return { languages: langs ?? [], platforms, countries };
  });
