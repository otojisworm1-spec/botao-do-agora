import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { getUserPlan } from "@/lib/plans";

/** Cliente com service role: gravações que o usuário não pode fazer direto pelo RLS. */
async function serviceDb() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}


const FREE_CATEGORIES = ["home", "pausa"] as const;
const COOLDOWN_HOURS = 24;

async function getPlan(supabase: any, userId: string) {
  return getUserPlan(supabase, userId);
}

async function lastCompletedAt(supabase: any, userId: string, categoryCode: string): Promise<Date | null> {
  const { data } = await supabase
    .from("media_activity_events")
    .select("completed_at")
    .eq("user_id", userId)
    .eq("category_code", categoryCode)
    .eq("completed", true)
    .order("completed_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data?.completed_at ? new Date(data.completed_at) : null;
}

function computeCooldown(last: Date | null): { locked: boolean; nextAvailableAt: string | null } {
  if (!last) return { locked: false, nextAvailableAt: null };
  const next = new Date(last.getTime() + COOLDOWN_HOURS * 3600_000);
  return next.getTime() > Date.now()
    ? { locked: true, nextAvailableAt: next.toISOString() }
    : { locked: false, nextAvailableAt: null };
}

const pickInput = z.object({ categoryCode: z.string().min(1).max(50), excludeIds: z.array(z.string().uuid()).max(50).optional() });

export const pickActivity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => pickInput.parse(raw))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const planCode = await getPlan(supabase, userId);
    const isFreeCat = (FREE_CATEGORIES as readonly string[]).includes(data.categoryCode);

    if (planCode === "free" && !isFreeCat) {
      return { locked: "premium" as const, activity: null, eventId: null, nextAvailableAt: null };
    }
    if (planCode === "free" && isFreeCat) {
      const last = await lastCompletedAt(supabase, userId, data.categoryCode);
      const cd = computeCooldown(last);
      if (cd.locked) return { locked: "cooldown" as const, activity: null, eventId: null, nextAvailableAt: cd.nextAvailableAt };
    }

    const { data: acts, error } = await supabase
      .from("activities")
      .select("id,title,body,category_codes,plan_codes")
      .eq("is_active", true)
      .contains("category_codes", [data.categoryCode])
      // "plus" é o nome antigo do Premium: atividades marcadas com ele valem para o Premium.
      .overlaps("plan_codes", planCode === "free" ? ["free"] : ["premium", "pro", "plus"]);
    if (error) throw error;
    let pool = (acts ?? []).filter((a: any) => !(data.excludeIds ?? []).includes(a.id));
    if (pool.length === 0) return { locked: false as const, activity: null, eventId: null, nextAvailableAt: null };

    const { data: events } = await supabase
      .from("activity_events")
      .select("activity_id,success")
      .eq("user_id", userId)
      .eq("category_code", data.categoryCode);
    const hasHistory = (events ?? []).some((e: any) => e.success === true);

    let picked: any;
    if (!hasHistory) {
      picked = pool[Math.floor(Math.random() * pool.length)];
    } else {
      const stats = new Map<string, { s: number; n: number }>();
      for (const e of events ?? []) {
        const cur = stats.get(e.activity_id) ?? { s: 0, n: 0 };
        cur.n += 1;
        if (e.success) cur.s += 1;
        stats.set(e.activity_id, cur);
      }
      pool.sort((a: any, b: any) => {
        const sa = stats.get(a.id); const sb = stats.get(b.id);
        const ra = sa ? sa.s / sa.n : 0;
        const rb = sb ? sb.s / sb.n : 0;
        return rb - ra;
      });
      picked = pool[0];
    }

    const { data: event } = await supabase
      .from("activity_events")
      .insert({ user_id: userId, activity_id: picked.id, category_code: data.categoryCode })
      .select("id").single();

    return { locked: false as const, activity: picked, eventId: event?.id ?? null, nextAvailableAt: null };
  });

const feedbackInput = z.object({ eventId: z.string().uuid(), success: z.boolean() });

export const recordFeedback = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => feedbackInput.parse(raw))
  .handler(async ({ data, context }) => {
    const { error } = await (await serviceDb())
      .from("activity_events")
      .update({ completed: true, success: data.success })
      .eq("id", data.eventId)
      .eq("user_id", context.userId);
    if (error) throw error;
    return { ok: true };
  });

export const getCooldowns = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const planCode = await getPlan(supabase, userId);
    const [home, pausa] = await Promise.all([
      lastCompletedAt(supabase, userId, "home"),
      lastCompletedAt(supabase, userId, "pausa"),
    ]);
    return {
      plan: planCode,
      home: planCode === "free" ? computeCooldown(home) : { locked: false, nextAvailableAt: null },
      pausa: planCode === "free" ? computeCooldown(pausa) : { locked: false, nextAvailableAt: null },
    };
  });

export const getHistory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("media_activity_events")
      .select("shown_at,category_code,completed")
      .eq("user_id", context.userId)
      .eq("completed", true)
      .order("shown_at", { ascending: true });
    if (error) throw error;
    const byDay = new Map<string, { date: string; home: number; pausa: number }>();
    for (const e of data ?? []) {
      const d = new Date(e.shown_at);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const label = `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getFullYear()).slice(2)}`;
      const cur = byDay.get(key) ?? { date: label, home: 0, pausa: 0 };
      if (e.category_code === "home") cur.home += 1;
      else if (e.category_code === "pausa") cur.pausa += 1;
      byDay.set(key, cur);
    }
    return { points: Array.from(byDay.values()) };
  });

export const listCategories = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("activity_categories").select("code,label,sort_order").order("sort_order");
    if (error) throw error;
    return { categories: data ?? [] };
  });

export const getProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [{ data: profile }, { data: sub }, { data: roles }, { data: contacts }] = await Promise.all([
      context.supabase.from("profiles").select("*").eq("id", context.userId).maybeSingle(),
      context.supabase.from("subscriptions").select("plan_code,status,current_period_end").eq("user_id", context.userId).maybeSingle(),
      context.supabase.from("user_roles").select("role").eq("user_id", context.userId),
      context.supabase.from("trusted_contacts").select("id,name,phone").eq("user_id", context.userId).order("created_at"),
    ]);
    return {
      profile: profile ?? {
        id: context.userId, full_name: null, avatar_url: null, phone: null,
        first_name: null, last_name: null, username: null, email: null, age: null, gender: null,
        created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      },
      subscription: sub ?? { plan_code: "free", status: "inactive", current_period_end: null },
      isAdmin: (roles ?? []).some(r => r.role === "admin"),
      trustedContacts: contacts ?? [],
    };
  });

const profileUpdate = z.object({
  first_name: z.string().trim().min(1).max(80).nullable().optional(),
  last_name: z.string().trim().max(80).nullable().optional(),
  full_name: z.string().trim().min(1).max(160).nullable().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  age: z.number().int().min(0).max(120).nullable().optional(),
  gender: z.enum(["masculino", "feminino", "outro", "nao_informar"]).nullable().optional(),
  avatar_url: z.string().url().nullable().optional(),
});

export const updateProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => profileUpdate.parse(raw))
  .handler(async ({ data, context }) => {
    const { buildNameFields } = await import("./user-name");
    const patch = { ...data, ...buildNameFields(data) };
    const { error } = await context.supabase
      .from("profiles")
      .upsert({ id: context.userId, ...patch });
    if (error) throw error;
    return { ok: true };
  });

const contactInput = z.object({ name: z.string().trim().min(1).max(120), phone: z.string().trim().min(5).max(40) });

export const addTrustedContact = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => contactInput.parse(raw))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("trusted_contacts")
      .insert({ user_id: context.userId, name: data.name, phone: data.phone });
    if (error) throw error;
    return { ok: true };
  });

export const removeTrustedContact = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("trusted_contacts").delete().eq("id", data.id).eq("user_id", context.userId);
    if (error) throw error;
    return { ok: true };
  });

export const listDynamicElements = createServerFn({ method: "GET" })
  .inputValidator((raw) => z.object({ slot: z.string().min(1).max(40) }).parse(raw))
  .handler(async ({ data }) => {
    const { createClient } = await import("@supabase/supabase-js");
    const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
      auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    });
    const { data: rows } = await supabase
      .from("dynamic_ui_elements")
      .select("id,label,href,icon,position")
      .eq("slot", data.slot).eq("is_active", true)
      .order("position");
    return { elements: rows ?? [] };
  });

export const getActivityUsage = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const [{ data: events }, { data: cats }] = await Promise.all([
      supabase
        .from("media_activity_events")
        .select("category_code,shown_at,completed,completed_at")
        .eq("user_id", userId)
        .order("shown_at", { ascending: false })
        .limit(500),
      supabase.from("activity_categories").select("code,label"),
    ]);
    const labels = new Map<string, string>((cats ?? []).map((c: any) => [c.code, c.label]));
    const counts = new Map<string, number>();
    for (const e of events ?? []) {
      if (!e.completed) continue;
      counts.set(e.category_code, (counts.get(e.category_code) ?? 0) + 1);
    }
    const top = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([code, count]) => ({ code, label: labels.get(code) ?? code, count }));
    const lastEvent = (events ?? []).find((e: any) => e.completed) ?? (events ?? [])[0] ?? null;
    return {
      top,
      last: lastEvent
        ? {
            label: labels.get(lastEvent.category_code) ?? lastEvent.category_code,
            at: lastEvent.completed_at ?? lastEvent.shown_at,
            completed: !!lastEvent.completed,
          }
        : null,
    };
  });
