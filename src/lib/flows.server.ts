/**
 * Server-only flow execution helpers shared by regular flows and challenge
 * missions. Keeps the random-cycle selection rules in a single place.
 */

export type FlowSegment = { text: string; start: number; end: number; pauseAfterMs?: number };
export type FlowActivityStep = {
  kind: "activity";
  order: number;
  title: string;
  audioUrl: string;
  segments: FlowSegment[];
  /** Playback rate configured by the admin for this activity; null falls back to 1.0. */
  playbackSpeed: number | null;
};
/** Timed pause between activities: text + countdown, never audio. */
export type FlowIntervalStep = {
  kind: "interval";
  order: number;
  intervalId: string;
  title: string;
  text: string;
  durationSeconds: number;
  subcategoryId: string | null;
};
/** A PDF document shown inside the activity, with a short-lived signed URL. */
export type FlowPdfStep = {
  kind: "pdf";
  order: number;
  pdfId: string;
  title: string;
  description: string;
  url: string;
};
export type FlowStepPayload = FlowActivityStep | FlowIntervalStep | FlowPdfStep;


type ActivityRow = {
  id: string;
  title: string;
  text: string;
  storage_path: string | null;
  timeline_json: { segments?: FlowSegment[] } | null;
  sentence_pause_ms: number | null;
  playback_speed: number | string | null;
};

function withPauses(activity: ActivityRow): FlowSegment[] {
  const scriptLines = activity.text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  return (activity.timeline_json?.segments ?? [])
    .filter((s) => typeof s.start === "number" && typeof s.end === "number")
    .map((segment, index, all) => {
      const marker = scriptLines[index]?.match(/\((\d+(?:[.,]\d+)?)\s*s\)/i);
      const explicitPause = marker ? Math.round(Number(marker[1].replace(",", ".")) * 1000) : 0;
      const automaticPause = index < all.length - 1 ? (activity.sentence_pause_ms ?? 0) : 0;
      return { ...segment, pauseAfterMs: explicitPause || automaticPause };
    });
}

/**
 * Random-cycle (shuffle without repetition) per user and subcategory.
 * Only when every activity of that subcategory has been shown does the
 * history reset and a brand new cycle start.
 */
async function pickFromCycle(
  supabase: any,
  userId: string,
  subcategoryId: string,
  voiceGender: string,
): Promise<ActivityRow | null> {
  const fetchPool = async (gender: string) => {
    const { data } = await supabase
      .from("activity_items")
      .select("id,title,text,storage_path,timeline_json,sentence_pause_ms,playback_speed")
      .eq("subcategory_id", subcategoryId)
      .eq("voice_gender", gender)
      .eq("is_active", true)
      .eq("status", "ready");
    return ((data ?? []) as ActivityRow[]).filter((a) => a.storage_path);
  };

  let pool = await fetchPool(voiceGender);
  if (pool.length === 0 && voiceGender === "male") pool = await fetchPool("female");
  if (pool.length === 0) return null;

  const { data: usedRows } = await supabase
    .from("user_subcategory_cycle")
    .select("activity_id")
    .eq("user_id", userId)
    .eq("subcategory_id", subcategoryId);
  const used = new Set(((usedRows ?? []) as { activity_id: string }[]).map((r) => r.activity_id));

  let fresh = pool.filter((a) => !used.has(a.id));
  if (fresh.length === 0) {
    await supabase
      .from("user_subcategory_cycle")
      .delete()
      .eq("user_id", userId)
      .eq("subcategory_id", subcategoryId);
    fresh = pool;
  }

  const picked = fresh[Math.floor(Math.random() * fresh.length)];
  await supabase
    .from("user_subcategory_cycle")
    .upsert(
      { user_id: userId, subcategory_id: subcategoryId, activity_id: picked.id },
      { onConflict: "user_id,subcategory_id,activity_id" },
    );
  return picked;
}

/**
 * Resolves every step of a flow into playable audio + synced text, and opens a
 * `media_activity_events` row so completion can be tracked.
 */
export async function buildFlowPayload(
  supabase: any,
  userId: string,
  flow: { id: string; name: string; category_code: string },
): Promise<{ title: string; steps: FlowStepPayload[]; eventId: string | null }> {
  const [{ data: stepRows }, { data: settings }] = await Promise.all([
    supabase
      .from("activity_flow_steps")
      .select("id,position,category_code,subcategory_id,selection_mode,step_type,fixed_item_id")
      .eq("flow_id", flow.id)
      .order("position"),
    supabase.from("ui_settings").select("activity_voice").eq("user_id", userId).maybeSingle(),
  ]);
  const steps = (stepRows ?? []) as {
    subcategory_id: string | null;
    step_type?: string | null;
    fixed_item_id?: string | null;
  }[];
  if (steps.length === 0) return { title: flow.name, steps: [], eventId: null };

  const voiceGender =
    (settings as { activity_voice?: string } | null)?.activity_voice === "masculino"
      ? "male"
      : "female";

  const { data: settingsRows } = await supabase.from("app_settings").select("key,value");
  const bucket =
    (settingsRows ?? []).find((r: { key: string }) => r.key === "STORAGE_BUCKET")?.value ||
    "activities";
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const payload: FlowStepPayload[] = [];
  for (const step of steps) {
    if (!step.subcategory_id) continue;

    if (step.step_type === "pdf") {
      type PdfRow = { id: string; title: string; description: string; storage_path: string };
      let picked: PdfRow | null = null;
      if (step.fixed_item_id) {
        const { data: fixed } = await supabase
          .from("pdf_activities")
          .select("id,title,description,storage_path")
          .eq("id", step.fixed_item_id)
          .eq("is_active", true)
          .maybeSingle();
        picked = (fixed as PdfRow | null) ?? null;
      }
      if (!picked) {
        const { data: rows } = await supabase
          .from("pdf_activities")
          .select("id,title,description,storage_path")
          .eq("is_active", true);
        const pool = (rows ?? []) as PdfRow[];
        if (pool.length === 0) continue;
        picked = pool[Math.floor(Math.random() * pool.length)];
      }
      const { data: signed } = await supabaseAdmin.storage
        .from("activity-pdfs")
        .createSignedUrl(picked.storage_path, 60 * 60);
      if (!signed?.signedUrl) continue;
      payload.push({
        kind: "pdf",
        order: payload.length + 1,
        pdfId: picked.id,
        title: picked.title,
        description: picked.description ?? "",
        url: signed.signedUrl,
      });
      continue;
    }

    // Interval steps never touch voice, storage or TTS: text + countdown only.
    if (step.step_type === "interval") {
      type IntervalRow = {
        id: string;
        internal_name: string;
        display_text: string;
        duration_seconds: number;
        subcategory_id: string | null;
      };
      let picked: IntervalRow | null = null;

      // A pinned interval wins; if it was deactivated or removed, fall back to the draw.
      if (step.fixed_item_id) {
        const { data: fixed } = await supabase
          .from("intervals")
          .select("id,internal_name,display_text,duration_seconds,subcategory_id")
          .eq("id", step.fixed_item_id)
          .eq("is_active", true)
          .maybeSingle();
        picked = (fixed as IntervalRow | null) ?? null;
      }

      if (!picked) {
        const { data: rows } = await supabase
          .from("intervals")
          .select("id,internal_name,display_text,duration_seconds,subcategory_id")
          .eq("subcategory_id", step.subcategory_id)
          .eq("is_active", true);
        const pool = (rows ?? []) as IntervalRow[];
        if (pool.length === 0) continue;
        picked = pool[Math.floor(Math.random() * pool.length)];
      }

      payload.push({
        kind: "interval",
        order: payload.length + 1,
        intervalId: picked.id,
        title: picked.internal_name,
        text: picked.display_text ?? "",
        durationSeconds: Math.min(99, Math.max(1, Number(picked.duration_seconds) || 1)),
        subcategoryId: picked.subcategory_id,
      });
      continue;
    }

    // Pinned activity: always the same audio, never consumes the random cycle.
    let picked: ActivityRow | null = null;
    if (step.fixed_item_id) {
      const { data: fixed } = await supabase
        .from("activity_items")
        .select("id,title,text,storage_path,timeline_json,sentence_pause_ms,playback_speed")
        .eq("id", step.fixed_item_id)
        .eq("is_active", true)
        .eq("status", "ready")
        .maybeSingle();
      const row = fixed as ActivityRow | null;
      if (row?.storage_path) picked = row;
    }
    if (!picked) {
      picked = await pickFromCycle(supabase, userId, step.subcategory_id, voiceGender);
    }
    if (!picked) continue;
    const segments = withPauses(picked);
    if (segments.length === 0) continue;
    const { data: signed } = await supabaseAdmin.storage
      .from(bucket)
      .createSignedUrl(picked.storage_path as string, 60 * 60 * 2);
    if (!signed?.signedUrl) continue;
    payload.push({
      kind: "activity",
      order: payload.length + 1,
      title: picked.title,
      audioUrl: signed.signedUrl,
      segments,
      playbackSpeed: picked.playback_speed != null ? Number(picked.playback_speed) : null,
    });
  }

  // A flow made only of intervals has no activity to track, but still plays.
  if (payload.length === 0) return { title: flow.name, steps: [], eventId: null };


  const { data: event } = await supabase
    .from("media_activity_events")
    .insert({
      user_id: userId,
      category_code: flow.category_code,
      voice: voiceGender === "male" ? "masculino" : "feminino",
      folder_key: flow.id,
    } as never)
    .select("id")
    .single();

  return {
    title: flow.name,
    steps: payload,
    eventId: (event as { id: string } | null)?.id ?? null,
  };
}
