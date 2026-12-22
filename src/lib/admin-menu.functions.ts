import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin, slugify } from "@/lib/admin-flows.server";

/**
 * Menu management: categories, subcategories and system entries.
 * Everything is stored in the database — no hardcoded menu anywhere.
 */

export const adminMenuTree = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as never);
    const [{ data: cats }, { data: subs }, { data: system }, { data: flows }] = await Promise.all([
      context.supabase
        .from("activity_categories")
        .select("id,code,label,icon,sort_order,is_public,is_clickable")
        .order("sort_order"),
      context.supabase
        .from("activity_subcategories")
        .select("id,category_id,category_code,code,label,sort_order,is_active,is_visible,is_clickable")
        .order("sort_order"),
      context.supabase
        .from("menu_system_items")
        .select("id,key,label,icon,sort_order,is_visible,is_clickable,requires_premium")
        .order("sort_order"),
      context.supabase.from("activity_flows").select("id,subcategory_id,is_active"),
    ]);
    return {
      categories: cats ?? [],
      subcategories: subs ?? [],
      systemItems: system ?? [],
      flows: flows ?? [],
    };
  });

/* ------------------------------- categories ------------------------------ */

export const adminSaveMenuCategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) =>
    z
      .object({
        id: z.string().uuid().optional(),
        code: z.string().trim().max(50).optional(),
        label: z.string().trim().min(1).max(120),
        icon: z.string().trim().max(40).optional(),
        sort_order: z.number().int().min(0).max(999).optional(),
        is_public: z.boolean().optional(),
        is_clickable: z.boolean().optional(),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);

    if (data.id) {
      const { error } = await context.supabase
        .from("activity_categories")
        .update({
          label: data.label,
          icon: data.icon ?? "sparkles",
          sort_order: data.sort_order ?? 0,
          is_public: data.is_public ?? true,
          is_clickable: data.is_clickable ?? true,
        })
        .eq("id", data.id);
      if (error) throw error;
      return { ok: true, id: data.id };
    }

    const base = (data.code?.trim() || slugify(data.label)) as string;
    if (!base) throw new Error("Informe um nome válido para a categoria.");
    const { data: existing } = await context.supabase
      .from("activity_categories")
      .select("code")
      .like("code", `${base}%`);
    const taken = new Set(((existing ?? []) as { code: string }[]).map((r) => r.code));
    let code = base;
    let n = 2;
    while (taken.has(code)) code = `${base}-${n++}`;

    const { data: row, error } = await context.supabase
      .from("activity_categories")
      .insert({
        code,
        label: data.label,
        icon: data.icon ?? "sparkles",
        sort_order: data.sort_order ?? 0,
        is_public: data.is_public ?? true,
        is_clickable: data.is_clickable ?? true,
      })
      .select("id")
      .single();
    if (error) throw error;
    return { ok: true, id: (row as { id: string }).id };
  });

export const adminReorderMenuCategories = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ ids: z.array(z.string().uuid()).max(200) }).parse(raw))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    await Promise.all(
      data.ids.map((id, index) =>
        context.supabase.from("activity_categories").update({ sort_order: index }).eq("id", id),
      ),
    );
    return { ok: true };
  });

export const adminDeleteMenuCategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const { data: cat } = await context.supabase
      .from("activity_categories")
      .select("code")
      .eq("id", data.id)
      .maybeSingle();
    if (!cat) throw new Error("Categoria não encontrada.");
    const code = (cat as { code: string }).code;

    const [{ count: subs }, { count: activities }, { count: flows }] = await Promise.all([
      context.supabase
        .from("activity_subcategories")
        .select("id", { count: "exact", head: true })
        .eq("category_id", data.id),
      context.supabase
        .from("activity_items")
        .select("id", { count: "exact", head: true })
        .eq("category", code),
      context.supabase
        .from("activity_flows")
        .select("id", { count: "exact", head: true })
        .eq("category_code", code),
    ]);
    if ((subs ?? 0) > 0)
      throw new Error("Exclua ou mova as subcategorias desta categoria antes de excluí-la.");
    if ((activities ?? 0) > 0)
      throw new Error("Esta categoria tem atividades vinculadas. Mova-as antes de excluir.");
    if ((flows ?? 0) > 0)
      throw new Error("Esta categoria é usada por fluxos. Remova os fluxos antes de excluir.");

    const { error } = await context.supabase
      .from("activity_categories")
      .delete()
      .eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });

/* ----------------------------- subcategories ----------------------------- */

export const adminSaveMenuSubcategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) =>
    z
      .object({
        id: z.string().uuid().optional(),
        category_id: z.string().uuid(),
        label: z.string().trim().min(1).max(120),
        sort_order: z.number().int().min(0).max(999).optional(),
        is_active: z.boolean().optional(),
        is_visible: z.boolean().optional(),
        is_clickable: z.boolean().optional(),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const { data: cat } = await context.supabase
      .from("activity_categories")
      .select("code")
      .eq("id", data.category_id)
      .maybeSingle();
    if (!cat) throw new Error("Categoria não encontrada.");

    const patch = {
      label: data.label,
      sort_order: data.sort_order ?? 0,
      is_active: data.is_active ?? true,
      is_visible: data.is_visible ?? true,
      is_clickable: data.is_clickable ?? true,
    };

    if (data.id) {
      const { error } = await context.supabase
        .from("activity_subcategories")
        .update(patch)
        .eq("id", data.id);
      if (error) throw error;
      return { ok: true, id: data.id };
    }

    const code = slugify(data.label);
    if (!code) throw new Error("Informe um nome válido para a subcategoria.");
    const { data: row, error } = await context.supabase
      .from("activity_subcategories")
      .insert({
        ...patch,
        code,
        category_id: data.category_id,
        category_code: (cat as { code: string }).code,
      })
      .select("id")
      .single();
    if (error) throw error;
    return { ok: true, id: (row as { id: string }).id };
  });

export const adminReorderMenuSubcategories = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ ids: z.array(z.string().uuid()).max(300) }).parse(raw))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    await Promise.all(
      data.ids.map((id, index) =>
        context.supabase.from("activity_subcategories").update({ sort_order: index }).eq("id", id),
      ),
    );
    return { ok: true };
  });

export const adminDeleteMenuSubcategory = createServerFn({ method: "POST" })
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

/* ---------------------------- system menu items --------------------------- */

export const adminSaveMenuSystemItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) =>
    z
      .object({
        id: z.string().uuid(),
        label: z.string().trim().min(1).max(120),
        icon: z.string().trim().max(40).optional(),
        sort_order: z.number().int().min(0).max(999).optional(),
        is_visible: z.boolean().optional(),
        is_clickable: z.boolean().optional(),
        requires_premium: z.boolean().optional(),
        required_plan: z.enum(["free", "plus", "premium"]).optional(),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const { error } = await context.supabase
      .from("menu_system_items")
      .update({
        label: data.label,
        icon: data.icon ?? "sparkles",
        sort_order: data.sort_order ?? 0,
        is_visible: data.is_visible ?? true,
        is_clickable: data.is_clickable ?? true,
        requires_premium: data.requires_premium ?? false,
        required_plan: data.required_plan ?? "free",
      })
      .eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });

export const adminReorderMenuSystemItems = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ ids: z.array(z.string().uuid()).max(50) }).parse(raw))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    await Promise.all(
      data.ids.map((id, index) =>
        context.supabase
          .from("menu_system_items")
          .update({ sort_order: 100 + index })
          .eq("id", id),
      ),
    );
    return { ok: true };
  });
