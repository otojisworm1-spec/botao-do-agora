import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { FlowStepPayload } from "@/lib/flows.server";

/** Cliente com service role: gravações que o usuário não pode fazer direto pelo RLS. */
async function serviceDb() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}


const CHALLENGE_SLUG = "desafio-7-dias";
/** Minimum streak (in days) that triggers the surprise invite. */
const INVITE_STREAK = 5;
/** How long before a declined invite may show again. */
const INVITE_RESHOW_DAYS = 7;

const localDateSchema = z.object({
  localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

type Ctx = { supabase: any; userId: string };

async function loadChallenge(supabase: any) {
  const { data } = await supabase
    .from("challenges")
    .select("id,slug,name,description,duration_days,is_active")
    .eq("slug", CHALLENGE_SLUG)
    .eq("is_active", true)
    .maybeSingle();
  return data as
    | { id: string; slug: string; name: string; description: string | null; duration_days: number }
    | null;
}

async function loadParticipation(context: Ctx, challengeId: string) {
  const { data } = await context.supabase
    .from("user_challenges")
    .select("id,source,status,current_day,last_completed_day,last_completed_date,started_at,completed_at")
    .eq("user_id", context.userId)
    .eq("challenge_id", challengeId)
    .maybeSingle();
  return data as {
    id: string;
    source: string;
    status: string;
    current_day: number;
    last_completed_day: number | null;
    last_completed_date: string | null;
  } | null;
}


/* ------------------------------------------------------------------ */
/* state                                                               */
/* ------------------------------------------------------------------ */

export const getChallengeState = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => localDateSchema.parse(raw))
  .handler(async ({ data, context }) => {
    const challenge = await loadChallenge(context.supabase);
    if (!challenge) return { challenge: null, participation: null, firstCompleted: false };

    const [participation, { data: days }, { data: profile }] = await Promise.all([
      loadParticipation(context, challenge.id),
      context.supabase
        .from("challenge_days")
        .select("day_number,title,flow_id")
        .eq("challenge_id", challenge.id)
        .order("day_number"),
      context.supabase
        .from("profiles")
        .select("first_challenge_completed")
        .eq("id", context.userId)
        .maybeSingle(),
    ]);

    let completedDays: number[] = [];
    let completedToday = false;
    if (participation) {
      const { data: doneRows } = await context.supabase
        .from("user_challenge_days")
        .select("day_number,local_date")
        .eq("user_challenge_id", participation.id);
      const rows = (doneRows ?? []) as { day_number: number; local_date: string }[];
      completedDays = rows.map((r) => r.day_number).sort((a, b) => a - b);
      completedToday = rows.some((r) => r.local_date === data.localDate);
    }

    return {
      challenge: {
        id: challenge.id,
        slug: challenge.slug,
        name: challenge.name,
        description: challenge.description,
        durationDays: challenge.duration_days,
        days: ((days ?? []) as { day_number: number; title: string }[]).map((d) => ({
          dayNumber: d.day_number,
          title: d.title,
        })),
      },
      participation: participation
        ? {
            id: participation.id,
            source: participation.source,
            status: participation.status,
            currentDay: participation.current_day,
            completedDays,
            completedToday,
          }
        : null,
      firstCompleted: !!(profile as { first_challenge_completed?: boolean } | null)
        ?.first_challenge_completed,
    };
  });

/* ------------------------------------------------------------------ */
/* participation                                                       */
/* ------------------------------------------------------------------ */

export const startChallenge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) =>
    z.object({ source: z.enum(["menu", "invite"]).default("menu") }).parse(raw),
  )
  .handler(async ({ data, context }) => {
    const challenge = await loadChallenge(context.supabase);
    if (!challenge) return { ok: false as const, reason: "unavailable" as const };

    const existing = await loadParticipation(context, challenge.id);
    if (existing) {
      if (existing.status === "abandoned") {
        await (await serviceDb())
          .from("user_challenges")
          .update({ status: "active" })
          .eq("id", existing.id);
      }
      return { ok: true as const, resumed: true, participationId: existing.id };
    }

    const { data: created, error } = await (await serviceDb())
      .from("user_challenges")
      .insert({
        user_id: context.userId,
        challenge_id: challenge.id,
        source: data.source,
        status: "active",
        current_day: 1,
      } as never)
      .select("id")
      .single();
    if (error) return { ok: false as const, reason: "error" as const };
    return { ok: true as const, resumed: false, participationId: (created as any).id as string };
  });

export const startChallengeMission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => localDateSchema.parse(raw))
  .handler(async ({ data, context }) => {
    const empty = {
      title: "",
      steps: [] as FlowStepPayload[],
      eventId: null as string | null,
      dayNumber: 0,
      blocked: null as "no_participation" | "already_today" | "finished" | "unavailable" | null,
    };

    const challenge = await loadChallenge(context.supabase);
    if (!challenge) return { ...empty, blocked: "unavailable" as const };

    const participation = await loadParticipation(context, challenge.id);
    if (!participation) return { ...empty, blocked: "no_participation" as const };
    if (participation.status === "completed") return { ...empty, blocked: "finished" as const };

    const { data: doneRows } = await context.supabase
      .from("user_challenge_days")
      .select("day_number,local_date")
      .eq("user_challenge_id", participation.id);
    const rows = (doneRows ?? []) as { day_number: number; local_date: string }[];
    if (rows.some((r) => r.local_date === data.localDate)) {
      return { ...empty, blocked: "already_today" as const };
    }

    const dayNumber = Math.min(participation.current_day, challenge.duration_days);
    const { data: dayRow } = await context.supabase
      .from("challenge_days")
      .select("day_number,title,flow_id")
      .eq("challenge_id", challenge.id)
      .eq("day_number", dayNumber)
      .maybeSingle();
    const flowId = (dayRow as { flow_id: string | null } | null)?.flow_id;
    if (!flowId) return { ...empty, dayNumber, blocked: "unavailable" as const };

    const { data: flowRow } = await context.supabase
      .from("activity_flows")
      .select("id,name,category_code,is_active")
      .eq("id", flowId)
      .maybeSingle();
    const flow = flowRow as { id: string; name: string; category_code: string; is_active: boolean } | null;
    if (!flow || !flow.is_active) return { ...empty, dayNumber, blocked: "unavailable" as const };

    // Challenge missions bypass the free-plan 24h cooldown on purpose.
    const { buildFlowPayload } = await import("@/lib/flows.server");
    const built = await buildFlowPayload(context.supabase, context.userId, flow);
    if (built.steps.length === 0) return { ...empty, dayNumber, blocked: "unavailable" as const };

    return {
      title: (dayRow as { title?: string } | null)?.title || built.title,
      steps: built.steps,
      eventId: built.eventId,
      dayNumber,
      blocked: null as null,
    };
  });

export const completeChallengeMission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => localDateSchema.extend({ dayNumber: z.number().int().min(1).max(60) }).parse(raw))
  .handler(async ({ data, context }) => {
    const challenge = await loadChallenge(context.supabase);
    if (!challenge) return { ok: false as const };

    const participation = await loadParticipation(context, challenge.id);
    if (!participation) return { ok: false as const };

    await (await serviceDb())
      .from("user_challenge_days")
      .upsert(
        {
          user_challenge_id: participation.id,
          user_id: context.userId,
          day_number: data.dayNumber,
          local_date: data.localDate,
        } as never,
        { onConflict: "user_challenge_id,day_number" },
      );

    const { data: doneRows } = await context.supabase
      .from("user_challenge_days")
      .select("day_number")
      .eq("user_challenge_id", participation.id);
    const total = ((doneRows ?? []) as { day_number: number }[]).length;
    const finished = total >= challenge.duration_days;

    await (await serviceDb())
      .from("user_challenges")
      .update({
        current_day: Math.min(data.dayNumber + 1, challenge.duration_days),
        last_completed_day: data.dayNumber,
        last_completed_date: data.localDate,
        status: finished ? "completed" : "active",
        completed_at: finished ? new Date().toISOString() : null,
      })
      .eq("id", participation.id);

    let isFirst = false;

    if (finished) {
      const { data: profile } = await context.supabase
        .from("profiles")
        .select("first_challenge_completed")
        .eq("id", context.userId)
        .maybeSingle();
      isFirst = !(profile as { first_challenge_completed?: boolean } | null)?.first_challenge_completed;
      if (isFirst) {
        await (await serviceDb())
          .from("profiles")
          .update({ first_challenge_completed: true })
          .eq("id", context.userId);
      }

    }

    return {
      ok: true as const,
      completedDays: total,
      finished,
      isFirst,
      currentDay: Math.min(data.dayNumber + 1, challenge.duration_days),
    };
  });

/* ------------------------------------------------------------------ */
/* invite                                                              */
/* ------------------------------------------------------------------ */

export const getChallengeInvite = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const none = { eligible: false as const, challenge: null };
    const challenge = await loadChallenge(context.supabase);
    if (!challenge) return none;

    const participation = await loadParticipation(context, challenge.id);
    if (participation) return none;


    const { data: stats } = await context.supabase
      .from("user_statistics")
      .select("current_streak")
      .eq("user_id", context.userId)
      .maybeSingle();
    const streak = (stats as { current_streak?: number } | null)?.current_streak ?? 0;
    if (streak < INVITE_STREAK) return none;

    const { data: invite } = await context.supabase
      .from("challenge_invites")
      .select("id,accepted_at,declined_at,last_shown_at,shown_count")
      .eq("user_id", context.userId)
      .eq("challenge_id", challenge.id)
      .maybeSingle();
    const row = invite as
      | { accepted_at: string | null; declined_at: string | null; last_shown_at: string | null }
      | null;
    if (row?.accepted_at) return none;
    if (row?.declined_at) {
      const age = Date.now() - new Date(row.declined_at).getTime();
      if (age < INVITE_RESHOW_DAYS * 86_400_000) return none;
    }

    return {
      eligible: true as const,
      challenge: { id: challenge.id, name: challenge.name, description: challenge.description },
    };
  });

export const respondChallengeInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) =>
    z.object({ action: z.enum(["shown", "accepted", "declined"]) }).parse(raw),
  )
  .handler(async ({ data, context }) => {
    const challenge = await loadChallenge(context.supabase);
    if (!challenge) return { ok: false as const };

    const { data: existing } = await context.supabase
      .from("challenge_invites")
      .select("id,shown_count")
      .eq("user_id", context.userId)
      .eq("challenge_id", challenge.id)
      .maybeSingle();

    const now = new Date().toISOString();
    const patch: Record<string, unknown> = {
      user_id: context.userId,
      challenge_id: challenge.id,
      last_shown_at: now,
      shown_count: ((existing as { shown_count?: number } | null)?.shown_count ?? 0) + (data.action === "shown" ? 1 : 0),
    };
    if (data.action === "accepted") patch.accepted_at = now;
    if (data.action === "declined") patch.declined_at = now;

    await (await serviceDb())
      .from("challenge_invites")
      .upsert(patch as never, { onConflict: "user_id,challenge_id" });

    return { ok: true as const };
  });

