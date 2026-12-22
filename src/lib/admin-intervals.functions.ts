import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin, slugify } from "@/lib/admin-flows.server";

/**
 * Intervals are pure UI pauses: text + countdown. Nothing here ever calls a
 * TTS/AI provider or touches storage — that pipeline belongs to activity_items.
 */

export const INTERVAL_CATEGORY = "intervalo";

export const adminListIntervals = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as never);
    const [{ data: intervals, error }, { data: subs }] = await Promise.all([
      context.supabase
        .from("intervals")
        .select("id,internal_name,display_text,subcategory_id,duration_seconds,is_active,sort_order")
        .order("sort_order")
        .order("internal_name"),
      context.supabase
        .from("activity_subcategories")
        .select("id,code,label,sort_order,is_active")
        .eq("category_code", INTERVAL_CATEGORY)
        .order("sort_order"),
    ]);
    if (error) throw error;
    return { intervals: intervals ?? [], subcategories: subs ?? [] };
  });

export const adminGetInterval = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const { data: row, error } = await context.supabase
      .from("intervals")
      .select("id,internal_name,display_text,subcategory_id,duration_seconds,is_active,sort_order")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw error;
    if (!row) throw new Error("Intervalo não encontrado.");
    return { interval: row };
  });

export const adminSaveIntervalSubcategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ label: z.string().trim().min(1).max(120) }).parse(raw))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const code = slugify(data.label);
    if (!code) throw new Error("Informe um nome válido para a subcategoria.");
    const { data: row, error } = await context.supabase
      .from("activity_subcategories")
      .insert({
        category_code: INTERVAL_CATEGORY,
        code,
        label: data.label,
        sort_order: 0,
        is_active: true,
      })
      .select("id")
      .single();
    if (error) throw error;
    return { ok: true, id: row.id as string };
  });

export const adminSaveInterval = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) =>
    z
      .object({
        id: z.string().uuid().optional(),
        internal_name: z.string().trim().min(1).max(160),
        display_text: z.string().trim().max(500),
        subcategory_id: z.string().uuid(),
        duration_seconds: z.number().int().min(1).max(99),
        is_active: z.boolean().optional(),
        sort_order: z.number().int().min(0).max(999).optional(),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const patch = {
      internal_name: data.internal_name,
      display_text: data.display_text,
      category_code: INTERVAL_CATEGORY,
      subcategory_id: data.subcategory_id,
      duration_seconds: data.duration_seconds,
      is_active: data.is_active ?? true,
      sort_order: data.sort_order ?? 0,
    };

    if (data.id) {
      const { error } = await context.supabase.from("intervals").update(patch).eq("id", data.id);
      if (error) throw error;
      return { ok: true, id: data.id };
    }

    const { data: row, error } = await context.supabase
      .from("intervals")
      .insert({ ...patch, created_by: context.userId })
      .select("id")
      .single();
    if (error) throw error;
    return { ok: true, id: row.id as string };
  });

/** How many flow steps point to this interval's subcategory — shown before deleting. */
export const adminIntervalUsage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const { data: row } = await context.supabase
      .from("intervals")
      .select("subcategory_id")
      .eq("id", data.id)
      .maybeSingle();
    const subId = (row as { subcategory_id: string | null } | null)?.subcategory_id ?? null;
    if (!subId) return { flows: 0 };
    const { data: steps } = await context.supabase
      .from("activity_flow_steps")
      .select("flow_id")
      .eq("subcategory_id", subId);
    const flows = new Set(((steps ?? []) as { flow_id: string }[]).map((s) => s.flow_id));
    return { flows: flows.size };
  });

export const adminDeleteInterval = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const { error } = await context.supabase.from("intervals").delete().eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });

/** Active interval counts per subcategory — powers the flow editor preview. */
export const adminIntervalStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as never);
    const { data } = await context.supabase
      .from("intervals")
      .select("subcategory_id")
      .eq("is_active", true);
    const counts: Record<string, number> = {};
    for (const row of (data ?? []) as { subcategory_id: string | null }[]) {
      if (!row.subcategory_id) continue;
      counts[row.subcategory_id] = (counts[row.subcategory_id] ?? 0) + 1;
    }
    return { counts };
  });
