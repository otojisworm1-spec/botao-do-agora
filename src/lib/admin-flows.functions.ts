import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin, slugify } from "@/lib/admin-flows.server";

/* ------------------------------------------------------------------ */
/* subcategories                                                       */
/* ------------------------------------------------------------------ */

export const adminListSubcategories = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as never);
    const { data, error } = await context.supabase
      .from("activity_subcategories")
      .select("id,category_code,code,label,sort_order,is_active")
      .order("category_code")
      .order("sort_order");
    if (error) throw error;
    return { subcategories: data ?? [] };
  });

export const adminSaveSubcategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) =>
    z
      .object({
        id: z.string().uuid().optional(),
        category_code: z.string().trim().min(1).max(50),
        code: z.string().trim().max(60).optional(),
        label: z.string().trim().min(1).max(120),
        sort_order: z.number().int().min(0).max(999).optional(),
        is_active: z.boolean().optional(),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const code = (data.code?.trim() || slugify(data.label)) as string;
    if (!code) throw new Error("Informe um nome válido para a subcategoria.");

    if (data.id) {
      const { error } = await context.supabase
        .from("activity_subcategories")
        .update({
          label: data.label,
          code,
          sort_order: data.sort_order ?? 0,
          is_active: data.is_active ?? true,
        })
        .eq("id", data.id);
      if (error) throw error;
      return { ok: true, id: data.id };
    }

    const { data: row, error } = await context.supabase
      .from("activity_subcategories")
      .insert({
        category_code: data.category_code,
        code,
        label: data.label,
        sort_order: data.sort_order ?? 0,
        is_active: data.is_active ?? true,
      })
      .select("id")
      .single();
    if (error) throw error;
    return { ok: true, id: row.id as string };
  });

export const adminReorderSubcategories = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ ids: z.array(z.string().uuid()).max(200) }).parse(raw))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    await Promise.all(
      data.ids.map((id, index) =>
        context.supabase
          .from("activity_subcategories")
          .update({ sort_order: index })
          .eq("id", id),
      ),
    );
    return { ok: true };
  });

export const adminDeleteSubcategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const [{ count: activities }, { count: steps }] = await Promise.all([
      context.supabase
        .from("activity_items")
        .select("id", { count: "exact", head: true })
        .eq("subcategory_id", data.id),
      context.supabase
        .from("activity_flow_steps")
        .select("id", { count: "exact", head: true })
        .eq("subcategory_id", data.id),
    ]);
    if ((activities ?? 0) > 0)
      throw new Error("Esta subcategoria tem atividades vinculadas. Mova-as antes de excluir.");
    if ((steps ?? 0) > 0)
      throw new Error("Esta subcategoria é usada por etapas de fluxo. Remova as etapas antes.");

    const { error } = await context.supabase
      .from("activity_subcategories")
      .delete()
      .eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });

/* ------------------------------------------------------------------ */
/* flows                                                               */
/* ------------------------------------------------------------------ */

export const adminListFlows = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as never);
    const [{ data: flows }, { data: steps }] = await Promise.all([
      context.supabase
        .from("activity_flows")
        .select("id,name,slug,category_code,subcategory_id,is_active,is_premium,required_plan,sort_order")
        .order("sort_order"),
      context.supabase.from("activity_flow_steps").select("id,flow_id"),
    ]);
    const counts = new Map<string, number>();
    for (const s of (steps ?? []) as { flow_id: string }[]) {
      counts.set(s.flow_id, (counts.get(s.flow_id) ?? 0) + 1);
    }
    return {
      flows: ((flows ?? []) as { id: string }[]).map((f) => ({
        ...f,
        step_count: counts.get(f.id) ?? 0,
      })),
    };
  });

export const adminGetFlow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const [{ data: flow }, { data: steps }] = await Promise.all([
      context.supabase
        .from("activity_flows")
        .select("id,name,slug,category_code,subcategory_id,is_active,is_premium,required_plan,sort_order")
        .eq("id", data.id)
        .maybeSingle(),
      context.supabase
        .from("activity_flow_steps")
        .select("id,position,category_code,subcategory_id,selection_mode,step_type,fixed_item_id")
        .eq("flow_id", data.id)
        .order("position"),
    ]);
    if (!flow) throw new Error("Fluxo não encontrado.");
    return { flow, steps: steps ?? [] };
  });

export const adminSaveFlow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) =>
    z
      .object({
        id: z.string().uuid().optional(),
        name: z.string().trim().min(1).max(160),
        category_code: z.string().trim().min(1).max(50),
        subcategory_id: z.string().uuid().nullable().optional(),
        is_active: z.boolean().optional(),
        is_premium: z.boolean().optional(),
        required_plan: z.enum(["free", "plus", "premium"]).optional(),
        sort_order: z.number().int().min(0).max(999).optional(),
        steps: z
          .array(
            z.object({
              category_code: z.string().trim().min(1).max(50),
              subcategory_id: z.string().uuid(),
              selection_mode: z.string().max(30).optional(),
              step_type: z.enum(["activity", "interval", "pdf"]).optional(),
              /** Empty/absent means "Aleatório" — the default for every step. */
              fixed_item_id: z.string().uuid().nullable().optional(),
            }),
          )
          .max(100)
          .optional(),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const patch = {
      name: data.name,
      category_code: data.category_code,
      subcategory_id: data.subcategory_id ?? null,
      is_active: data.is_active ?? true,
      is_premium: data.is_premium ?? true,
      required_plan: data.required_plan ?? (data.is_premium === false ? "free" : "plus"),
      sort_order: data.sort_order ?? 0,
    };

    let flowId = data.id ?? null;
    if (flowId) {
      const { error } = await context.supabase
        .from("activity_flows")
        .update(patch)
        .eq("id", flowId);
      if (error) throw error;
    } else {
      const base = slugify(data.name) || "fluxo";
      const { data: existing } = await context.supabase
        .from("activity_flows")
        .select("slug")
        .like("slug", `${base}%`);
      const taken = new Set(((existing ?? []) as { slug: string }[]).map((r) => r.slug));
      let slug = base;
      let n = 2;
      while (taken.has(slug)) slug = `${base}-${n++}`;

      const { data: row, error } = await context.supabase
        .from("activity_flows")
        .insert({ ...patch, slug })
        .select("id")
        .single();
      if (error) throw error;
      flowId = row.id as string;
    }

    if (data.steps) {
      // A fixed item must belong to the same subcategory as its step; otherwise
      // fall back to "Aleatório" instead of persisting an inconsistent pointer.
      const resolvedFixed = await Promise.all(
        data.steps.map(async (s) => {
          if (!s.fixed_item_id) return null;
          if (s.step_type === "pdf") {
            const { data: pdf } = await context.supabase
              .from("pdf_activities").select("id").eq("id", s.fixed_item_id).maybeSingle();
            return pdf ? s.fixed_item_id : null;
          }
          const table = (s.step_type ?? "activity") === "interval" ? "intervals" : "activity_items";
          const { data: row } = await context.supabase
            .from(table)
            .select("id")
            .eq("id", s.fixed_item_id)
            .eq("subcategory_id", s.subcategory_id)
            .maybeSingle();
          return row ? s.fixed_item_id : null;
        }),
      );

      await context.supabase.from("activity_flow_steps").delete().eq("flow_id", flowId);
      if (data.steps.length > 0) {
        const { error } = await context.supabase.from("activity_flow_steps").insert(
          data.steps.map((s, index) => ({
            flow_id: flowId,
            position: index,
            category_code: s.category_code,
            subcategory_id: s.subcategory_id,
            selection_mode: s.selection_mode ?? "random_cycle",
            step_type: s.step_type ?? "activity",
            fixed_item_id: resolvedFixed[index],
          })),
        );
        if (error) throw error;
      }
    }

    return { ok: true, id: flowId as string };
  });

export const adminDeleteFlow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const { error } = await context.supabase.from("activity_flows").delete().eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });

/** Activity counts per subcategory — powers the flow preview panel. */
export const adminSubcategoryStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as never);
    const { data } = await context.supabase
      .from("activity_items")
      .select("subcategory_id")
      .eq("is_active", true)
      .eq("status", "ready");
    const counts: Record<string, number> = {};
    for (const row of (data ?? []) as { subcategory_id: string | null }[]) {
      if (!row.subcategory_id) continue;
      counts[row.subcategory_id] = (counts[row.subcategory_id] ?? 0) + 1;
    }
    // PDFs live under the internal "pdf" category's single subcategory.
    const [{ data: pdfSub }, { count: pdfCount }] = await Promise.all([
      context.supabase.from("activity_subcategories").select("id").eq("category_code", "pdf").limit(1).maybeSingle(),
      context.supabase.from("pdf_activities").select("id", { count: "exact", head: true }).eq("is_active", true),
    ]);
    if (pdfSub) counts[(pdfSub as { id: string }).id] = pdfCount ?? 0;
    return { counts };
  });

/**
 * Names of the concrete items an admin can pin to a flow step, grouped by
 * subcategory: activities on one side, intervals on the other.
 */
export const adminListSelectableItems = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as never);
    const [{ data: activities }, { data: intervals }] = await Promise.all([
      context.supabase
        .from("activity_items")
        .select("id,title,subcategory_id,voice_gender")
        .eq("is_active", true)
        .eq("status", "ready")
        .order("title"),
      context.supabase
        .from("intervals")
        .select("id,internal_name,subcategory_id,duration_seconds")
        .eq("is_active", true)
        .order("sort_order")
        .order("internal_name"),
    ]);

    const byActivity: Record<string, { id: string; label: string }[]> = {};
    for (const a of (activities ?? []) as {
      id: string;
      title: string;
      subcategory_id: string | null;
      voice_gender: string | null;
    }[]) {
      if (!a.subcategory_id) continue;
      (byActivity[a.subcategory_id] ??= []).push({
        id: a.id,
        label: a.voice_gender ? `${a.title} (${a.voice_gender === "male" ? "masc." : "fem."})` : a.title,
      });
    }

    const byInterval: Record<string, { id: string; label: string }[]> = {};
    for (const i of (intervals ?? []) as {
      id: string;
      internal_name: string;
      subcategory_id: string | null;
      duration_seconds: number;
    }[]) {
      if (!i.subcategory_id) continue;
      (byInterval[i.subcategory_id] ??= []).push({
        id: i.id,
        label: `${i.internal_name} (${i.duration_seconds}s)`,
      });
    }

    const [{ data: pdfSub }, { data: pdfs }] = await Promise.all([
      context.supabase.from("activity_subcategories").select("id").eq("category_code", "pdf").limit(1).maybeSingle(),
      context.supabase.from("pdf_activities").select("id,title").eq("is_active", true).order("title"),
    ]);
    if (pdfSub) {
      byActivity[(pdfSub as { id: string }).id] = ((pdfs ?? []) as { id: string; title: string }[]).map((p) => ({
        id: p.id,
        label: p.title,
      }));
    }

    return { activities: byActivity, intervals: byInterval };
  });
