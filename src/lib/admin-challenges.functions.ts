/** Admin server functions for the 7-day challenge module. */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin } from "@/lib/admin-flows.server";

export const adminGetChallenge = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { data: challenge } = await context.supabase
      .from("challenges")
      .select("id,slug,name,description,duration_days,is_active")
      .order("created_at")
      .limit(1)
      .maybeSingle();
    if (!challenge) return { challenge: null, days: [], flows: [] };

    const [{ data: days }, { data: flows }] = await Promise.all([
      context.supabase
        .from("challenge_days")
        .select("id,day_number,title,flow_id")
        .eq("challenge_id", (challenge as any).id)
        .order("day_number"),
      context.supabase.from("activity_flows").select("id,name,is_active").order("name"),
    ]);

    return { challenge, days: days ?? [], flows: flows ?? [] };
  });

export const adminSaveChallenge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) =>
    z
      .object({
        id: z.string().uuid(),
        name: z.string().min(2),
        description: z.string().nullable().optional(),
        is_active: z.boolean(),
        days: z.array(
          z.object({
            id: z.string().uuid(),
            title: z.string().min(1),
            flow_id: z.string().uuid().nullable(),
          }),
        ),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    await context.supabase
      .from("challenges")
      .update({
        name: data.name,
        description: data.description ?? null,
        is_active: data.is_active,
      } as never)
      .eq("id", data.id);

    for (const day of data.days) {
      await context.supabase
        .from("challenge_days")
        .update({
          title: day.title,
          flow_id: day.flow_id,
        } as never)
        .eq("id", day.id);
    }
    return { ok: true as const };
  });

/** Funnel: invites shown/accepted, participations, completions, reward redemptions. */
export const adminChallengeStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const count = async (table: string, apply: (q: any) => any = (q) => q) => {
      const { count: n } = await apply(
        (context.supabase as any).from(table).select("id", { count: "exact", head: true }),
      );
      return n ?? 0;
    };


    const [shown, accepted, declined, started, completed, rewards, rewardsUsed] = await Promise.all([
      count("challenge_invites", (q) => q.gt("shown_count", 0)),
      count("challenge_invites", (q) => q.not("accepted_at", "is", null)),
      count("challenge_invites", (q) => q.not("declined_at", "is", null)),
      count("user_challenges"),
      count("user_challenges", (q) => q.eq("status", "completed")),
      count("user_rewards"),
      count("user_rewards", (q) => q.not("used_at", "is", null)),
    ]);

    return { shown, accepted, declined, started, completed, rewards, rewardsUsed };
  });
