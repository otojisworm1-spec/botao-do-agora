import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Cliente com service role: gravações que o usuário não pode fazer direto pelo RLS. */
async function serviceDb() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}


export const getVoicePreference = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("ui_settings")
      .select("activity_voice")
      .eq("user_id", context.userId)
      .maybeSingle();
    return { voice: (data as { activity_voice?: string } | null)?.activity_voice ?? "feminino" };
  });

export const setVoicePreference = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ voice: z.enum(["feminino", "masculino"]) }).parse(raw))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("ui_settings")
      .upsert({ user_id: context.userId, activity_voice: data.voice } as never);
    if (error) throw error;
    return { ok: true };
  });

type Segment = { text: string; start: number; end: number; pauseAfterMs?: number };

/**
 * Returns a ready-made activity: one MP3 plus the pre-processed timeline.
 * No AI or TTS runs here — everything was generated in the admin panel.
 */
export const getActivityBundle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ categoryCode: z.string().min(1).max(50) }).parse(raw))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const [{ data: cat }, { data: settings }] = await Promise.all([
      supabase
        .from("activity_categories")
        .select("code,label")
        .eq("code", data.categoryCode)
        .maybeSingle(),
      supabase.from("ui_settings").select("activity_voice").eq("user_id", userId).maybeSingle(),
    ]);

    const category = cat as { code: string; label: string } | null;
    const empty = {
      steps: [] as { order: number; text: string; audioUrl: string; playbackSpeed: number | null }[],
      segments: [] as Segment[],
      audioUrl: null as string | null,
      playbackSpeed: null as number | null,
      eventId: null as string | null,
      title: category?.label ?? "",
      folderKey: null as string | null,
      locked: null as "premium" | "cooldown" | null,
    };
    if (!category) return empty;

    // Plan gating: free users only get "home" and "pausa", once every 24h
    const { data: sub } = await supabase
      .from("subscriptions")
      .select("plan_code,status")
      .eq("user_id", userId)
      .maybeSingle();
    const planCode = (sub as { plan_code?: string } | null)?.plan_code ?? "free";
    const isFree = planCode === "free";
    if (isFree && !["home", "pausa"].includes(data.categoryCode)) {
      return { ...empty, locked: "premium" as const };
    }
    if (isFree) {
      const { data: last } = await supabase
        .from("media_activity_events")
        .select("completed_at")
        .eq("user_id", userId)
        .eq("category_code", data.categoryCode)
        .eq("completed", true)
        .order("completed_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      const lastAt = (last as { completed_at?: string } | null)?.completed_at;
      if (lastAt && Date.now() - new Date(lastAt).getTime() < 24 * 3600_000) {
        return { ...empty, locked: "cooldown" as const };
      }
    }

    const voiceGender =
      (settings as { activity_voice?: string } | null)?.activity_voice === "masculino"
        ? "male"
        : "female";

    const pickPool = async (gender: string) => {
      const { data: rows } = await supabase
        .from("activity_items")
        .select("id,title,text,storage_path,timeline_json,sentence_pause_ms,playback_speed")
        .eq("category", data.categoryCode)
        .eq("language", "pt-BR")
        .eq("voice_gender", gender)
        .eq("is_active", true)
        .eq("status", "ready");
      return (rows ?? []) as {
        id: string;
        title: string;
        text: string;
        storage_path: string | null;
        timeline_json: { segments?: Segment[] } | null;
        sentence_pause_ms: number | null;
        playback_speed: number | string | null;
      }[];
    };

    let pool = await pickPool(voiceGender);
    if (pool.length === 0 && voiceGender === "male") pool = await pickPool("female");
    pool = pool.filter((a) => a.storage_path);
    if (pool.length === 0) return empty;

    // Non-repetition: don't repeat an activity until the cycle is exhausted
    const { data: seenRows } = await supabase
      .from("media_activity_events")
      .select("folder_key")
      .eq("user_id", userId)
      .eq("category_code", data.categoryCode)
      .order("shown_at", { ascending: false })
      .limit(200);
    const seen = new Set(((seenRows ?? []) as { folder_key: string }[]).map((r) => r.folder_key));
    let fresh = pool.filter((a) => !seen.has(a.id));
    if (fresh.length === 0) fresh = pool;

    const picked = fresh[Math.floor(Math.random() * fresh.length)];

    const { data: settingsRows } = await supabase.from("app_settings").select("key,value");
    const bucket =
      (settingsRows ?? []).find((r: { key: string }) => r.key === "STORAGE_BUCKET")?.value ||
      "activities";

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: signed } = await supabaseAdmin.storage
      .from(bucket)
      .createSignedUrl(picked.storage_path as string, 60 * 60 * 2);
    if (!signed?.signedUrl) return empty;

    const scriptLines = picked.text
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean);
    const segments = (picked.timeline_json?.segments ?? [])
      .filter((s) => typeof s.start === "number" && typeof s.end === "number")
      .map((segment, index, all) => {
        const marker = scriptLines[index]?.match(/\((\d+(?:[.,]\d+)?)\s*s\)/i);
        const explicitPause = marker ? Math.round(Number(marker[1].replace(",", ".")) * 1000) : 0;
        const automaticPause = index < all.length - 1 ? (picked.sentence_pause_ms ?? 0) : 0;
        return {
          ...segment,
          pauseAfterMs: explicitPause || automaticPause,
        };
      });

    const { data: event } = await supabase
      .from("media_activity_events")
      .insert({
        user_id: userId,
        category_code: data.categoryCode,
        voice: voiceGender === "male" ? "masculino" : "feminino",
        folder_key: picked.id,
      } as never)
      .select("id")
      .single();

    const playbackSpeed = picked.playback_speed != null ? Number(picked.playback_speed) : null;

    return {
      steps: segments.map((s, i) => ({
        order: i + 1,
        text: s.text,
        audioUrl: signed.signedUrl,
        playbackSpeed,
      })),
      segments,
      audioUrl: signed.signedUrl,
      playbackSpeed,
      eventId: (event as { id: string } | null)?.id ?? null,
      title: picked.title || category.label,
      folderKey: picked.id as string | null,
      locked: null as "premium" | "cooldown" | null,
    };
  });

export const completeMediaActivity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ eventId: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { error } = await (await serviceDb())
      .from("media_activity_events")
      .update({ completed: true, completed_at: new Date().toISOString() } as never)
      .eq("id", data.eventId)
      .eq("user_id", context.userId);
    if (error) throw error;
    return { ok: true };
  });
