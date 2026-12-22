import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { getUserPlan, hasPlan, normalizePlan, type PlanCode } from "@/lib/plans";
import type { FlowSegment, FlowStepPayload } from "@/lib/flows.server";

export type { FlowSegment, FlowStepPayload };


/* ------------------------------------------------------------------ */
/* menu                                                                */
/* ------------------------------------------------------------------ */

/**
 * Menu is fully data-driven: public categories, their active subcategories and
 * the flow attached to each entry. Internal categories (is_public = false, e.g.
 * "Conectores") are filtered out on the server, never only in the UI.
 */
export const listMenu = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;
    const [{ data: cats }, { data: subs }, { data: flows }, { data: system }] = await Promise.all([
      supabase
        .from("activity_categories")
        .select("id,code,label,icon,sort_order,is_public,is_clickable")
        .eq("is_public", true)
        .order("sort_order"),
      supabase
        .from("activity_subcategories")
        .select("id,category_id,category_code,label,sort_order,is_active,is_visible,is_clickable")
        .eq("is_active", true)
        .eq("is_visible", true)
        .order("sort_order"),
      supabase
        .from("activity_flows")
        .select("id,slug,name,category_code,subcategory_id,is_active,is_premium,required_plan,sort_order")
        .eq("is_active", true)
        .order("sort_order"),
      supabase
        .from("menu_system_items")
        .select("id,key,label,icon,sort_order,is_visible,is_clickable,requires_premium,required_plan")
        .eq("is_visible", true)
        .order("sort_order"),
    ]);

    const flowRows = (flows ?? []) as {
      slug: string;
      subcategory_id: string | null;
      is_premium: boolean;
      required_plan: string | null;
    }[];
    const subRows = (subs ?? []) as {
      id: string;
      category_id: string | null;
      category_code: string;
      label: string;
      is_clickable: boolean;
    }[];

    const categories = (
      (cats ?? []) as {
        id: string;
        code: string;
        label: string;
        icon: string | null;
        is_clickable: boolean;
      }[]
    ).map((c) => {
      const entries = subRows
        .filter((s) => (s.category_id ? s.category_id === c.id : s.category_code === c.code))
        .map((s) => {
          const flow = flowRows.find((f) => f.subcategory_id === s.id);
          return {
            subcategoryId: s.id,
            label: s.label,
            flowSlug: flow?.slug ?? null,
            isPremium: flow?.is_premium ?? false,
            requiredPlan: normalizePlan(flow?.required_plan ?? (flow?.is_premium ? "plus" : "free")) as PlanCode,
            isClickable: s.is_clickable && !!flow,
          };
        });
      return {
        id: c.id,
        code: c.code,
        label: c.label,
        icon: c.icon ?? "sparkles",
        isClickable: c.is_clickable,
        entries,
      };
    });

    const systemItems = (
      (system ?? []) as {
        id: string;
        key: string;
        label: string;
        icon: string | null;
        is_clickable: boolean;
        requires_premium: boolean;
        required_plan: string | null;
      }[]
    ).map((s) => ({
      id: s.id,
      key: s.key,
      label: s.label,
      icon: s.icon ?? "sparkles",
      isClickable: s.is_clickable,
      requiresPremium: s.requires_premium,
      requiredPlan: normalizePlan(s.required_plan ?? (s.requires_premium ? "premium" : "free")) as PlanCode,
    }));

    return { categories, systemItems };
  });

/* ------------------------------------------------------------------ */
/* execution                                                           */
/* ------------------------------------------------------------------ */

export const startFlow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ slug: z.string().min(1).max(120) }).parse(raw))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { buildFlowPayload } = await import("@/lib/flows.server");

    const empty = {
      title: "",
      steps: [] as FlowStepPayload[],
      eventId: null as string | null,
      locked: null as "premium" | "cooldown" | null,
    };

    const { data: flowRow } = await supabase
      .from("activity_flows")
      .select("id,name,slug,category_code,is_active,is_premium,required_plan")
      .eq("slug", data.slug)
      .eq("is_active", true)
      .maybeSingle();
    const flow = flowRow as {
      id: string;
      name: string;
      category_code: string;
      is_premium: boolean;
      required_plan: string | null;
    } | null;
    if (!flow) return empty;

    // Plan gating is rank based: each flow declares the minimum plan it needs.
    const plan = await getUserPlan(supabase, userId);
    const requiredPlan = normalizePlan(flow.required_plan ?? (flow.is_premium ? "plus" : "free"));
    const isFree = plan === "free";

    if (!hasPlan(plan, requiredPlan)) return { ...empty, locked: "premium" as const };
    if (isFree) {
      const { data: last } = await supabase
        .from("media_activity_events")
        .select("completed_at")
        .eq("user_id", userId)
        .eq("category_code", flow.category_code)
        .eq("completed", true)
        .order("completed_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      const lastAt = (last as { completed_at?: string } | null)?.completed_at;
      if (lastAt && Date.now() - new Date(lastAt).getTime() < 24 * 3600_000) {
        return { ...empty, locked: "cooldown" as const };
      }
    }

    const built = await buildFlowPayload(supabase, userId, flow);
    return { ...built, locked: null as "premium" | "cooldown" | null };

  });
