import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

type Ctx = { supabase: any; userId: string };

async function assertAdmin(context: Ctx) {
  // Exige papel de admin E sessão com 2FA (aal2). Ver migration 20261221140000_admin_2fa.sql.
  const { data, error } = await context.supabase.rpc("is_admin");
  if (error || !data) throw new Error("Acesso restrito a administradores.");
}

async function loadSettings(supabase: any): Promise<Record<string, string>> {
  const { data } = await supabase.from("app_settings").select("key,value");
  const out: Record<string, string> = {};
  for (const row of data ?? []) out[row.key] = row.value;
  return out;
}

/** ElevenLabs only accepts 0.7 – 1.2; anything slower comes from sentence pauses. */
export function clampSpeed(value: number) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 1;
  return Math.min(1.2, Math.max(0.7, Math.round(n * 100) / 100));
}

/** Default accent per language, used when an activity has none stored. */
export function defaultAccent(language: string) {
  return language.toLowerCase().startsWith("pt") ? "br" : "us";
}

/**
 * Voice ID keys. Accent-specific keys win (VOICE_PT_BR_FEMALE); the older
 * language-only keys (VOICE_PT_FEMALE) stay as fallback.
 */
function voiceKeys(language: string, gender: string, accent?: string | null) {
  const lang = language.startsWith("pt") ? "PT" : "EN";
  const g = gender === "male" ? "MALE" : "FEMALE";
  const acc = (accent || defaultAccent(language)).toUpperCase();
  return [`VOICE_${lang}_${acc}_${g}`, `VOICE_${lang}_${g}`];
}

async function logOperation(
  supabase: any,
  adminId: string,
  operation: string,
  activityId: string | null,
  title: string | null,
  details: Record<string, unknown> = {},
) {
  await supabase.from("activity_audit_log").insert({
    activity_id: activityId,
    activity_title: title,
    admin_id: adminId,
    operation,
    details,
  });
}

/* ------------------------------------------------------------------ */
/* generation core (shared by create / regenerate / translate)          */
/* ------------------------------------------------------------------ */

async function generateAudioAndTimeline(params: {
  settings: Record<string, string>;
  text: string;
  language: string;
  voiceGender: string;
  category: string;
  activityId: string;
  accent?: string | null;
  speed?: number | null;
  sentencePauseMs?: number | null;
}) {
  const {
    parseScript,
    buildSsml,
    timelineFromAlignment,
    timelineFromWords,
    elevenLabsProvider,
    sttLanguageCode,
    ttsLanguageCode,
  } = await import("@/lib/tts.server");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const s = params.settings;
  const keys = voiceKeys(params.language, params.voiceGender, params.accent);
  const voiceId = keys.map((k) => s[k]).find((v) => v && v.trim().length > 0);
  if (!voiceId) {
    throw new Error(
      `Voice ID não configurado para ${keys[0]}. Preencha em Configurações → Vozes.`,
    );
  }

  const parts = parseScript(params.text);
  if (parts.length === 0) throw new Error("O texto da atividade está vazio.");

  const sentencePause =
    params.sentencePauseMs ?? Number(s.SENTENCE_PAUSE_MS ?? 0) ?? 0;
  const { ssmlText, ranges } = buildSsml(parts, Number.isFinite(sentencePause) ? sentencePause : 0);

  const speed = clampSpeed(params.speed ?? Number(s.VOICE_SPEED ?? 1));

  const result = await elevenLabsProvider.synthesize({
    ssmlText,
    voiceId,
    modelId: s.TTS_MODEL || "eleven_multilingual_v2",
    languageCode: ttsLanguageCode(params.language),
    settings: {
      stability: Number(s.VOICE_STABILITY ?? 0.5),
      similarity: Number(s.VOICE_SIMILARITY ?? 0.75),
      style: Number(s.VOICE_STYLE ?? 0.3),
      speed,
    },
  });


  let timeline = result.alignment ? timelineFromAlignment(parts, ranges, result.alignment) : null;
  let source: "alignment" | "stt" = "alignment";

  if (!timeline) {
    source = "stt";
    const stt = await elevenLabsProvider.transcribeWithTimestamps({
      audio: result.audio,
      modelId: s.STT_MODEL || "scribe_v2",
      languageCode: sttLanguageCode(params.language),
    });
    timeline = timelineFromWords(parts, stt.words);
  }

  const gender = params.voiceGender === "male" ? "male" : "female";
  const bucket = s.STORAGE_BUCKET || "activities";
  const path = `${params.language}/${gender}/${params.category}/${params.activityId}.mp3`;

  const { error: upErr } = await supabaseAdmin.storage
    .from(bucket)
    .upload(path, result.audio as unknown as ArrayBuffer, {
      contentType: "audio/mpeg",
      upsert: true,
    });
  if (upErr) throw new Error(`Falha ao salvar o áudio: ${upErr.message}`);

  const lastEnd = timeline.segments[timeline.segments.length - 1]?.end ?? 0;
  const tailPause = parts[parts.length - 1]?.pauseMs ?? 0;

  return {
    storagePath: path,
    timeline,
    timelineSource: source,
    durationMs: Math.round(lastEnd * 1000) + tailPause,
    scriptJson: parts,
  };
}

/* ------------------------------------------------------------------ */
/* settings / languages / categories                                    */
/* ------------------------------------------------------------------ */

export const adminGetSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as Ctx);
    const settings = await loadSettings(context.supabase);
    return { settings, elevenLabsConnected: Boolean(process.env.ELEVENLABS_API_KEY) };
  });

export const adminSaveSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) =>
    z.object({ entries: z.record(z.string().max(80), z.string().max(500)) }).parse(raw),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    const rows = Object.entries(data.entries).map(([key, value]) => ({ key, value }));
    const { error } = await context.supabase.from("app_settings").upsert(rows);
    if (error) throw error;
    return { ok: true };
  });

export const adminListLanguages = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("languages")
      .select("code,label,is_active,sort_order")
      .order("sort_order");
    return { languages: data ?? [] };
  });

export const adminSaveLanguage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) =>
    z
      .object({
        code: z.string().trim().min(2).max(10),
        label: z.string().trim().min(1).max(80),
        is_active: z.boolean(),
        sort_order: z.number().int().min(0).max(999),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    const { error } = await context.supabase.from("languages").upsert(data);
    if (error) throw error;
    return { ok: true };
  });

export const adminDeleteLanguage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ code: z.string().min(2).max(10) }).parse(raw))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    const { error } = await context.supabase.from("languages").delete().eq("code", data.code);
    if (error) throw error;
    return { ok: true };
  });

export const adminListCategories = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("activity_categories")
      .select("code,label,sort_order,folder_name,is_public")
      .order("sort_order");
    return { categories: data ?? [] };
  });

export const adminSaveCategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) =>
    z
      .object({
        code: z.string().trim().min(1).max(50),
        label: z.string().trim().min(1).max(120),
        sort_order: z.number().int().min(0).max(999),
        is_public: z.boolean().optional(),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    const { error } = await context.supabase.from("activity_categories").upsert(data);
    if (error) throw error;
    return { ok: true };
  });

export const adminDeleteCategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ code: z.string().min(1).max(50) }).parse(raw))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    const { error } = await context.supabase
      .from("activity_categories")
      .delete()
      .eq("code", data.code);
    if (error) throw error;
    return { ok: true };
  });

/* ------------------------------------------------------------------ */
/* activities                                                          */
/* ------------------------------------------------------------------ */

export const adminListActivities = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) =>
    z
      .object({
        category: z.string().max(50).optional(),
        subcategory_id: z.string().uuid().optional(),
        language: z.string().max(10).optional(),
        voice_gender: z.string().max(10).optional(),
        status: z.string().max(20).optional(),
        search: z.string().max(120).optional(),
        playback_speed: z.union([z.number().min(0.25).max(3), z.literal("none")]).optional(),
      })
      .parse(raw ?? {}),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    let q = context.supabase
      .from("activity_items")
      .select("id,title,category,subcategory_id,language,voice_gender,status,is_active,duration_ms,timeline_source,playback_speed,created_at,updated_at")
      .order("updated_at", { ascending: false })
      .limit(500);
    if (data.category) q = q.eq("category", data.category);
    if (data.subcategory_id) q = q.eq("subcategory_id", data.subcategory_id);
    if (data.language) q = q.eq("language", data.language);
    if (data.voice_gender) q = q.eq("voice_gender", data.voice_gender);
    if (data.status) q = q.eq("status", data.status);
    if (data.search) q = q.ilike("title", `%${data.search}%`);
    if (data.playback_speed === "none") q = q.is("playback_speed", null);
    else if (typeof data.playback_speed === "number")
      q = q.eq("playback_speed", data.playback_speed);
    const { data: rows, error } = await q;
    if (error) throw error;
    return { activities: rows ?? [] };
  });

/** Applies one playback speed to the activities that already exist, respecting the active filters. */
export const adminBulkSetPlaybackSpeed = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) =>
    z
      .object({
        playback_speed: z.number().min(0.25).max(3),
        onlyUnset: z.boolean().optional(),
        category: z.string().max(50).optional(),
        language: z.string().max(10).optional(),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    let q = context.supabase
      .from("activity_items")
      .update({ playback_speed: data.playback_speed })
      .lte("created_at", new Date().toISOString());
    if (data.category) q = q.eq("category", data.category);
    if (data.language) q = q.eq("language", data.language);
    if (data.onlyUnset) q = q.is("playback_speed", null);
    const { data: rows, error } = await q.select("id");
    if (error) throw error;
    const updated = (rows ?? []).length;
    await logOperation(context.supabase, context.userId, "edit", null, null, {
      bulk_playback_speed: data.playback_speed,
      only_unset: data.onlyUnset ?? false,
      category: data.category ?? null,
      language: data.language ?? null,
      updated,
    });
    return { updated };
  });

export const adminGetActivity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    const { data: row, error } = await context.supabase
      .from("activity_items")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw error;
    if (!row) throw new Error("Atividade não encontrada.");

    let audioUrl: string | null = null;
    if (row.storage_path) {
      const settings = await loadSettings(context.supabase);
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: signed } = await supabaseAdmin.storage
        .from(settings.STORAGE_BUCKET || "activities")
        .createSignedUrl(row.storage_path, 60 * 60 * 8);
      audioUrl = signed?.signedUrl ?? null;
    }
    return { activity: row, audioUrl };
  });

const activityInput = z.object({
  title: z.string().trim().min(1).max(160),
  category: z.string().trim().min(1).max(50),
  subcategory_id: z.string().uuid(),
  language: z.string().trim().min(2).max(10),
  accent: z.string().trim().min(2).max(20).optional(),
  voice_gender: z.enum(["female", "male"]),
  speed: z.number().min(0.7).max(1.2).optional(),
  playback_speed: z.number().min(0.25).max(3).optional(),
  sentence_pause_ms: z.number().int().min(0).max(5000).optional(),
  text: z.string().trim().min(1).max(20000),
});

export const adminCreateActivity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => activityInput.parse(raw))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    const settings = await loadSettings(context.supabase);
    const accent = data.accent || defaultAccent(data.language);

    const { data: created, error } = await context.supabase
      .from("activity_items")
      .insert({ ...data, accent, status: "generating", created_by: context.userId })
      .select("id")
      .single();
    if (error) throw error;
    const id = created.id as string;

    try {
      const gen = await generateAudioAndTimeline({
        settings,
        text: data.text,
        language: data.language,
        voiceGender: data.voice_gender,
        category: data.category,
        activityId: id,
        accent,
        speed: data.speed ?? null,
        sentencePauseMs: data.sentence_pause_ms ?? null,
      });

      await context.supabase
        .from("activity_items")
        .update({
          storage_path: gen.storagePath,
          audio_url: gen.storagePath,
          timeline_json: gen.timeline,
          timeline_source: gen.timelineSource,
          duration_ms: gen.durationMs,
          script_json: gen.scriptJson,
          status: "ready",
        })
        .eq("id", id);
      await logOperation(context.supabase, context.userId, "create", id, data.title, {
        timeline_source: gen.timelineSource,
      });
      return { ok: true, id };
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      await context.supabase.from("activity_items").update({ status: "error" }).eq("id", id);
      await logOperation(context.supabase, context.userId, "create", id, data.title, {
        error: message,
      });
      throw new Error(message);
    }
  });

export const adminUpdateActivity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) =>
    z
      .object({
        id: z.string().uuid(),
        title: z.string().trim().min(1).max(160).optional(),
        category: z.string().trim().min(1).max(50).optional(),
        subcategory_id: z.string().uuid().optional(),
        language: z.string().trim().min(2).max(10).optional(),
        accent: z.string().trim().min(2).max(20).optional(),
        voice_gender: z.enum(["female", "male"]).optional(),
        speed: z.number().min(0.7).max(1.2).optional(),
        playback_speed: z.number().min(0.25).max(3).optional(),
        sentence_pause_ms: z.number().int().min(0).max(5000).optional(),
        text: z.string().trim().min(1).max(20000).optional(),
        is_active: z.boolean().optional(),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    const { id, ...patch } = data;
    const { error } = await context.supabase.from("activity_items").update(patch).eq("id", id);
    if (error) throw error;
    await logOperation(context.supabase, context.userId, "edit", id, patch.title ?? null, patch);
    return { ok: true };
  });

export const adminUpdateTimeline = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) =>
    z
      .object({
        id: z.string().uuid(),
        segments: z
          .array(
            z.object({
              text: z.string().max(2000),
              start: z.number().min(0).max(36000),
              end: z.number().min(0).max(36000),
            }),
          )
          .max(200),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    const { error } = await context.supabase
      .from("activity_items")
      .update({ timeline_json: { segments: data.segments }, timeline_source: "manual" })
      .eq("id", data.id);
    if (error) throw error;
    await logOperation(context.supabase, context.userId, "edit", data.id, null, {
      timeline: "manual update",
    });
    return { ok: true };
  });

export const adminDeleteActivity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    const { data: row } = await context.supabase
      .from("activity_items")
      .select("title,storage_path")
      .eq("id", data.id)
      .maybeSingle();

    if (row?.storage_path) {
      const settings = await loadSettings(context.supabase);
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.storage
        .from(settings.STORAGE_BUCKET || "activities")
        .remove([row.storage_path]);
    }
    const { error } = await context.supabase.from("activity_items").delete().eq("id", data.id);
    if (error) throw error;
    await logOperation(context.supabase, context.userId, "delete", null, row?.title ?? null);
    return { ok: true };
  });

export const adminDuplicateActivity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    const { data: row, error } = await context.supabase
      .from("activity_items")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (error || !row) throw new Error("Atividade não encontrada.");

    const { data: copy, error: insErr } = await context.supabase
      .from("activity_items")
      .insert({
        title: `${row.title} (cópia)`,
        category: row.category,
        subcategory_id: row.subcategory_id,
        language: row.language,
        accent: row.accent,
        speed: row.speed,
        sentence_pause_ms: row.sentence_pause_ms,
        playback_speed: row.playback_speed,
        voice_gender: row.voice_gender,
        text: row.text,
        script_json: row.script_json,
        timeline_json: row.timeline_json,
        timeline_source: row.timeline_source,
        duration_ms: row.duration_ms,
        status: "draft",
        is_active: false,
        created_by: context.userId,
      })
      .select("id")
      .single();
    if (insErr) throw insErr;

    await logOperation(context.supabase, context.userId, "duplicate", copy.id, row.title, {
      source_id: row.id,
    });
    return { ok: true, id: copy.id as string };
  });

export const adminRegenerateAudio = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) =>
    z
      .object({
        id: z.string().uuid(),
        language: z.string().min(2).max(10),
        accent: z.string().trim().min(2).max(20).optional(),
        voice_gender: z.enum(["female", "male"]),
        speed: z.number().min(0.7).max(1.2).optional(),
        sentence_pause_ms: z.number().int().min(0).max(5000).optional(),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    const settings = await loadSettings(context.supabase);
    const { data: row, error } = await context.supabase
      .from("activity_items")
      .select("id,title,text,category,accent,speed,sentence_pause_ms")
      .eq("id", data.id)
      .maybeSingle();
    if (error || !row) throw new Error("Atividade não encontrada.");

    const accent = data.accent || row.accent || defaultAccent(data.language);
    const speed = data.speed ?? (row.speed != null ? Number(row.speed) : null);
    const sentencePauseMs = data.sentence_pause_ms ?? row.sentence_pause_ms ?? null;

    const gen = await generateAudioAndTimeline({
      settings,
      text: row.text,
      language: data.language,
      voiceGender: data.voice_gender,
      category: row.category,
      activityId: row.id,
      accent,
      speed,
      sentencePauseMs,
    });

    const { error: updErr } = await context.supabase
      .from("activity_items")
      .update({
        language: data.language,
        accent,
        voice_gender: data.voice_gender,
        speed,
        sentence_pause_ms: sentencePauseMs,
        storage_path: gen.storagePath,
        audio_url: gen.storagePath,
        timeline_json: gen.timeline,
        timeline_source: gen.timelineSource,
        duration_ms: gen.durationMs,
        script_json: gen.scriptJson,
        status: "ready",
      })
      .eq("id", row.id);
    if (updErr) throw updErr;


    await logOperation(context.supabase, context.userId, "regenerate", row.id, row.title, {
      language: data.language,
      voice_gender: data.voice_gender,
      timeline_source: gen.timelineSource,
    });
    return { ok: true };
  });

export const adminTranslateText = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) =>
    z
      .object({
        id: z.string().uuid(),
        targetLanguage: z.string().min(2).max(10),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    const settings = await loadSettings(context.supabase);
    const { data: row } = await context.supabase
      .from("activity_items")
      .select("title,text,language")
      .eq("id", data.id)
      .maybeSingle();
    if (!row) throw new Error("Atividade não encontrada.");

    const { translateText } = await import("@/lib/tts.server");
    const [text, title] = await Promise.all([
      translateText({
        text: row.text,
        from: row.language,
        to: data.targetLanguage,
        model: settings.TRANSLATION_MODEL || "openai/gpt-5.6-sol",
      }),
      translateText({
        text: row.title,
        from: row.language,
        to: data.targetLanguage,
        model: settings.TRANSLATION_MODEL || "openai/gpt-5.6-sol",
      }),
    ]);
    return { text, title: title.replace(/^["']|["']$/g, "") };
  });

export const adminCreateTranslatedActivity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) =>
    z
      .object({
        sourceId: z.string().uuid(),
        title: z.string().trim().min(1).max(160),
        text: z.string().trim().min(1).max(20000),
        language: z.string().min(2).max(10),
        accent: z.string().trim().min(2).max(20).optional(),
        voice_gender: z.enum(["female", "male"]),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    const settings = await loadSettings(context.supabase);
    const { data: source } = await context.supabase
      .from("activity_items")
      .select("category,subcategory_id,speed,sentence_pause_ms")
      .eq("id", data.sourceId)
      .maybeSingle();
    if (!source) throw new Error("Atividade de origem não encontrada.");

    const accent = data.accent || defaultAccent(data.language);
    const speed = source.speed != null ? Number(source.speed) : null;
    const sentencePauseMs = source.sentence_pause_ms ?? null;

    const { data: created, error } = await context.supabase
      .from("activity_items")
      .insert({
        title: data.title,
        category: source.category,
        subcategory_id: source.subcategory_id,
        language: data.language,
        accent,
        voice_gender: data.voice_gender,
        speed,
        sentence_pause_ms: sentencePauseMs,
        text: data.text,
        status: "generating",
        created_by: context.userId,
      })
      .select("id")
      .single();
    if (error) throw error;

    const gen = await generateAudioAndTimeline({
      settings,
      text: data.text,
      language: data.language,
      voiceGender: data.voice_gender,
      category: source.category,
      activityId: created.id,
      accent,
      speed,
      sentencePauseMs,
    });


    await context.supabase
      .from("activity_items")
      .update({
        storage_path: gen.storagePath,
        audio_url: gen.storagePath,
        timeline_json: gen.timeline,
        timeline_source: gen.timelineSource,
        duration_ms: gen.durationMs,
        script_json: gen.scriptJson,
        status: "ready",
      })
      .eq("id", created.id);

    await logOperation(context.supabase, context.userId, "translate", created.id, data.title, {
      source_id: data.sourceId,
      language: data.language,
    });
    return { ok: true, id: created.id as string };
  });

/* ------------------------------------------------------------------ */
/* dashboard / history / storage                                        */
/* ------------------------------------------------------------------ */

export const adminDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as Ctx);
    const { data: rows } = await context.supabase
      .from("activity_items")
      .select("id,title,category,language,voice_gender,status,created_at,updated_at");

    const list = rows ?? [];
    const tally = (key: "category" | "language" | "voice_gender") => {
      const m = new Map<string, number>();
      for (const r of list) m.set(r[key], (m.get(r[key]) ?? 0) + 1);
      return Array.from(m, ([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count);
    };

    const sortBy = (key: "created_at" | "updated_at") =>
      [...list]
        .sort((a, b) => new Date(b[key]).getTime() - new Date(a[key]).getTime())
        .slice(0, 5)
        .map((r) => ({ id: r.id, title: r.title, at: r[key], status: r.status }));

    const settings = await loadSettings(context.supabase);
    const missingVoices = ["VOICE_PT_MALE", "VOICE_PT_FEMALE", "VOICE_EN_MALE", "VOICE_EN_FEMALE"]
      .filter((k) => !settings[k]);

    return {
      total: list.length,
      ready: list.filter((r) => r.status === "ready").length,
      byCategory: tally("category"),
      byLanguage: tally("language"),
      byVoice: tally("voice_gender"),
      lastCreated: sortBy("created_at"),
      lastEdited: sortBy("updated_at"),
      integrations: {
        elevenlabs: Boolean(process.env.ELEVENLABS_API_KEY),
        ai: Boolean(process.env.OPENAI_API_KEY),
        bucket: settings.STORAGE_BUCKET || "activities",
        missingVoices,
      },
    };
  });

export const adminHistory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as Ctx);
    const { data } = await context.supabase
      .from("activity_audit_log")
      .select("id,activity_id,activity_title,admin_id,operation,details,created_at")
      .order("created_at", { ascending: false })
      .limit(200);

    const ids = Array.from(new Set((data ?? []).map((r: any) => r.admin_id).filter(Boolean)));
    const names = new Map<string, string>();
    if (ids.length > 0) {
      const { data: profiles } = await context.supabase
        .from("profiles")
        .select("id,full_name")
        .in("id", ids);
      for (const p of profiles ?? []) names.set(p.id, p.full_name ?? p.id);
    }
    return {
      entries: (data ?? []).map((r: any) => ({ ...r, admin_name: names.get(r.admin_id) ?? "—" })),
    };
  });

export const adminStorageOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as Ctx);
    const settings = await loadSettings(context.supabase);
    const bucket = settings.STORAGE_BUCKET || "activities";
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: activities } = await context.supabase
      .from("activity_items")
      .select("id,title,storage_path,language,voice_gender,category");

    const known = new Map<string, any>();
    for (const a of activities ?? []) if (a.storage_path) known.set(a.storage_path, a);

    const files: { path: string; size: number; linked: boolean; title: string | null }[] = [];
    const { data: buckets } = await supabaseAdmin.storage.listBuckets();
    const bucketExists = (buckets ?? []).some((b: any) => b.name === bucket);

    async function walk(prefix: string, depth: number) {
      if (depth > 4) return;
      const { data: entries } = await supabaseAdmin.storage
        .from(bucket)
        .list(prefix, { limit: 500 });
      for (const e of entries ?? []) {
        const path = prefix ? `${prefix}/${e.name}` : e.name;
        if (e.id === null || e.metadata === null) await walk(path, depth + 1);
        else
          files.push({
            path,
            size: (e.metadata as any)?.size ?? 0,
            linked: known.has(path),
            title: known.get(path)?.title ?? null,
          });
      }
    }
    if (bucketExists) await walk("", 0);

    return {
      bucket,
      bucketExists,
      files: files.sort((a, b) => a.path.localeCompare(b.path)),
      totalBytes: files.reduce((s, f) => s + f.size, 0),
      orphans: files.filter((f) => !f.linked).length,
    };
  });
