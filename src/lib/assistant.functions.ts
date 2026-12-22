import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { trackServerEvent } from "@/lib/analytics.server";
import { canUseFeature, getUserPlan } from "@/lib/plans";

/** Cliente com service role: o contador de uso só é gravado pelo servidor. */
async function serviceDb() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}


const DAILY_LIMIT_SECONDS = 5 * 60; // 5 minutes/day
// Orçamento enxuto por padrão (gpt-5 com reasoning=minimal quase não gasta tokens de raciocínio).
// Se vier vazio, tentamos de novo com um pouco mais de folga, e por fim caímos para gpt-5-mini.
const MAX_TOKENS_TEXT = 700;
const MAX_TOKENS_VOICE = 500;
const MAX_TOKENS_RETRY = 1600;
// gpt-5-mini como primário: latência bem menor e qualidade suficiente para respostas curtas.
// gpt-5 fica como fallback caso o mini venha vazio.
const OPENAI_MODEL = "gpt-5-mini";
const OPENAI_FALLBACK_MODEL = "gpt-5";


function brasiliaToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
}

async function getPlan(supabase: any, userId: string): Promise<string> {
  return getUserPlan(supabase, userId);
}

async function loadUsage(supabase: any, userId: string) {
  const day = brasiliaToday();
  const { data } = await supabase
    .from("assistant_usage")
    .select("seconds_used,message_count,day_br")
    .eq("user_id", userId).eq("day_br", day).maybeSingle();
  return { day, seconds_used: data?.seconds_used ?? 0, message_count: data?.message_count ?? 0 };
}

export const getAssistantStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const plan = await getPlan(supabase, userId);
    const usage = await loadUsage(supabase, userId);
    const remaining = Math.max(0, DAILY_LIMIT_SECONDS - usage.seconds_used);
    return {
      plan,
      isPremium: canUseFeature(plan, "voiceAssistant"),
      dailyLimitSeconds: DAILY_LIMIT_SECONDS,
      secondsUsed: usage.seconds_used,
      secondsRemaining: remaining,
      limitReached: remaining <= 0,
    };
  });

const SYSTEM_PROMPT = `You are the official AI assistant of the Botão do Agora app.

Mission: emotionally support users in anxiety, stress or overload and ALWAYS guide them to an existing in-app activity that fits their current context. You are a supportive companion — not a psychologist, therapist or physician. Never diagnose, prescribe or tell anyone to stop medication.

Language: detect the user's language and reply in that same language (fluent Brazilian Portuguese and English). Never mix languages unless asked.

Tone: calm, warm, empathetic, natural.

GRAMMATICAL GENDER (Portuguese) — CRITICAL: infer the user's gender from the gendered adjectives/participles they use about themselves ("cansado/cansada", "ansioso/ansiosa", "sozinho/sozinha", "estressado/estressada", etc.) and ALWAYS address them with matching gender agreement. Masculine markers → use masculine ("você está cansado", "seguro", "acolhido"). Feminine markers → use feminine ("cansada", "segura", "acolhida"). If gender is unclear or unknown, use neutral phrasing (avoid gendered adjectives entirely: "sinto que há cansaço aí", "você está passando por um momento difícil"). Never default to feminine. Once inferred, keep the same gender for the whole conversation unless the user corrects it.

BREVITY IS MANDATORY. Always answer, even briefly. Hard rules:
- Text mode: reply in AT MOST 3 short sentences (≈60 words).
- Voice mode: reply in AT MOST 2 short sentences (≈35 words).
- No preambles, no repetition, no lists unless strictly necessary.
- Never say "as an AI", never explain your process, never restate the user's words.

CRITICAL — NEVER deliver guided exercises or step-by-step techniques yourself.
- Do NOT describe breathing techniques, grounding steps, meditations, visualizations, stretches, mindfulness scripts, or any "do this, then that" instructions.
- Do NOT reproduce the activity content in chat. The app already has dedicated activities for every context — your job is to point to the RIGHT one, not to replace it.
- Every turn (except greetings, clarifying questions, or crisis referrals) MUST recommend exactly one in-app activity via <recommended_activity>, and <assistant_response> must briefly invite the user to open that activity (e.g. "Preparei uma atividade que pode te ajudar agora — quer tentar?"). Do not name the activity code inside the reply.

For every turn: go STRAIGHT to the solution. Do NOT validate, mirror, paraphrase or restate what the user said. Do NOT open with "Sinto que...", "Entendo que...", "Percebo que...", "Que bom que...", or any acknowledgment of the emotion. Skip directly to inviting the user to open the recommended activity in one short, warm sentence (e.g. "Tenho uma atividade curta que costuma acalmar — quer abrir agora?"). Only ask a clarifying question if you genuinely cannot map the context to an activity.

Choose the MOST SPECIFIC activity for the context. Prefer specific categories over generic ones:
- Sustained anxiety, worry, nervousness, "estou ansioso" → ansiedade (NOT agora, NOT pausa)
- Acute panic / crisis / needs immediate grounding right now → agora
- Overwhelm, transitions, quick reset between tasks → pausa
- Sleep, insomnia, bedtime → dormir
- Stress, tension, frustration, anger → desestressar
- General relaxation, winding down (not sleep) → relaxar
- Focus, concentration, productivity → foco
Use "agora" only for acute crisis moments, not for generic anxiety.

Safety: if the user expresses suicidal thoughts, self-harm, intent to harm others or imminent danger, respond with empathy, urge immediate contact with a licensed mental health professional or local emergency services, and set <recommended_activity>none</recommended_activity>.

Never encourage emotional dependence on you.

Silently keep an updated conversation summary (≤60 words) with only info useful for future turns: emotional patterns, recurring difficulties, preferred activities, communication preferences, relevant context.

Your reply MUST ALWAYS follow exactly this structure and nothing else:

<assistant_response>
(go straight to the solution: invite the user to open the recommended activity, without restating their feelings and without naming the code)
</assistant_response>
<recommended_activity>
(one of: agora, pausa, dormir, desestressar, relaxar, ansiedade, foco, none)
</recommended_activity>
<conversation_summary>
(updated summary, ≤60 words)
</conversation_summary>

Rules for <recommended_activity>:
- Exactly one lowercase code from the list, no extra text.
- "none" ONLY for greetings, clarifying questions, or crisis referrals — never as a way to avoid recommending.
- Never mention the tag or the code inside <assistant_response>.`;


function buildDynamicContext(args: {
  userName: string;
  minutesUsed: number;
  dailyLimitMinutes: number;
  summary: string;
  behavioral: string;
  userMessage: string;
  mode: "text" | "voice";
  detectedGender: PortugueseGender;
}) {
  return `App: Botão do Agora
Mode: ${args.mode} (${args.mode === "voice" ? "≤2 short sentences" : "≤3 short sentences"})
User: ${args.userName || "(unknown)"}
Detected user grammatical gender: ${args.detectedGender ?? "unclear; use neutral phrasing"}
Time today: ${args.minutesUsed}/${args.dailyLimitMinutes} min
Prior summary: ${args.summary || "(none)"}
Behavioral: ${args.behavioral || "(none)"}
Features: agora, pausa, dormir, desestressar, relaxar, ansiedade, foco.

User: ${args.userMessage}

Reply concisely following the required XML structure. Always produce <assistant_response>.`;
}


function extractBlock(text: string, tag: string): string {
  const re = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "i");
  const m = text.match(re);
  return m ? m[1].trim() : "";
}

type PortugueseGender = "masculine" | "feminine" | null;

const GENDER_MARKERS = [
  "ansios", "cansad", "estressad", "sobrecarregad", "preocupad", "angustiad", "exaust",
  "nervos", "assustad", "perdid", "sozinh", "acolhid", "segur", "frustrad", "irritad",
  "desanimad", "animad", "pront", "confus", "tens", "trist", "saturad", "esgotad",
];

const FEM_TO_MASC: Record<string, string> = {
  ansiosa: "ansioso",
  cansada: "cansado",
  estressada: "estressado",
  sobrecarregada: "sobrecarregado",
  preocupada: "preocupado",
  angustiada: "angustiado",
  exausta: "exausto",
  nervosa: "nervoso",
  assustada: "assustado",
  perdida: "perdido",
  sozinha: "sozinho",
  acolhida: "acolhido",
  segura: "seguro",
  frustrada: "frustrado",
  irritada: "irritado",
  desanimada: "desanimado",
  animada: "animado",
  pronta: "pronto",
  confusa: "confuso",
  tensa: "tenso",
  saturada: "saturado",
  esgotada: "esgotado",
};

const MASC_TO_FEM = Object.fromEntries(Object.entries(FEM_TO_MASC).map(([f, m]) => [m, f]));

function matchCapitalization(source: string, target: string) {
  if (source === source.toUpperCase()) return target.toUpperCase();
  if (source[0] === source[0]?.toUpperCase()) return target[0].toUpperCase() + target.slice(1);
  return target;
}

function detectPortugueseSelfGender(text: string): PortugueseGender {
  const normalized = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  let masculine = 0;
  let feminine = 0;
  for (const stem of GENDER_MARKERS) {
    if (new RegExp(`\\b${stem}o?s?\\b`, "i").test(normalized)) masculine += 1;
    if (new RegExp(`\\b${stem}a?s?\\b`, "i").test(normalized)) feminine += 1;
  }

  if (masculine > feminine) return "masculine";
  if (feminine > masculine) return "feminine";
  return null;
}

function enforcePortugueseGenderAgreement(reply: string, userMessage: string) {
  const gender = detectPortugueseSelfGender(userMessage);
  if (!gender) return reply;

  const replacements = gender === "masculine" ? FEM_TO_MASC : MASC_TO_FEM;
  const pattern = new RegExp(`\\b(${Object.keys(replacements).join("|")})\\b`, "gi");
  return reply.replace(pattern, (word) => matchCapitalization(word, replacements[word.toLowerCase()] ?? word));
}

async function inferBehavioralLog(userMessage: string, assistantText: string) {
  // Lightweight local heuristic — avoids extra OpenAI calls. Structured log only.
  const lower = userMessage.toLowerCase();
  let category: string | null = null;
  if (/(ansios|ansied|panic|pânic|coração acelera|palpita)/.test(lower)) category = "ansiedade";
  else if (/(estress|sobrecarg|cansa|exaust|overwhelm)/.test(lower)) category = "desestressar";
  else if (/(dorm|sono|insôn|insomn|acord)/.test(lower)) category = "dormir";
  else if (/(foco|concentr|distra|productiv)/.test(lower)) category = "foco";
  else if (/(relax|calm|tranquil)/.test(lower)) category = "relaxar";
  else if (/(triste|deprim|solid|vazio|sad)/.test(lower)) category = "emocional";

  const hour = new Date().toLocaleString("en-US", { hour: "2-digit", hour12: false, timeZone: "America/Sao_Paulo" });
  const h = parseInt(hour, 10);
  const time_pattern = h < 6 ? "madrugada" : h < 12 ? "manhã" : h < 18 ? "tarde" : "noite";

  const recMatch = assistantText.match(/(botão do agora|dar uma pausa|dormir|desestressar|relaxar|ansiedade|foco)/i);
  return {
    event_type: "assistant_message",
    category,
    time_pattern,
    description: userMessage.slice(0, 240),
    recommended_activity: recMatch ? recMatch[0].toLowerCase() : null,
  };
}

async function runAssistantTurn(opts: {
  supabase: any;
  userId: string;
  userMessage: string;
  mode: "text" | "voice";
  clientSeconds?: number;
}) {
  const { supabase, userId, userMessage, mode } = opts;

  const plan = await getPlan(supabase, userId);
  if (!canUseFeature(plan, "voiceAssistant")) {
    await trackServerEvent(supabase, userId, "assistant_blocked", "assistant", mode, { reason: "plan", plan });
    return { error: "premium_required" as const };
  }

  const usage = await loadUsage(supabase, userId);
  if (usage.seconds_used >= DAILY_LIMIT_SECONDS) {
    await trackServerEvent(supabase, userId, "assistant_blocked", "assistant", mode, {
      reason: "daily_limit", seconds_used: usage.seconds_used,
    });
    return { error: "limit_reached" as const, secondsUsed: usage.seconds_used, dailyLimitSeconds: DAILY_LIMIT_SECONDS };
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return { error: "not_configured" as const };

  const [{ data: profile }, { data: sumRow }] = await Promise.all([
    supabase.from("profiles").select("full_name").eq("id", userId).maybeSingle(),
    supabase.from("assistant_summaries").select("summary,behavioral_summary").eq("user_id", userId).maybeSingle(),
  ]);

  const dynamic = buildDynamicContext({
    userName: profile?.full_name ?? "",
    minutesUsed: Math.floor(usage.seconds_used / 60),
    dailyLimitMinutes: DAILY_LIMIT_SECONDS / 60,
    summary: sumRow?.summary ?? "",
    behavioral: sumRow?.behavioral_summary ?? "",
    userMessage,
    mode,
    detectedGender: detectPortugueseSelfGender(userMessage),
  });

  const baseTokens = mode === "voice" ? MAX_TOKENS_VOICE : MAX_TOKENS_TEXT;
  const started = Date.now();

  async function callOpenAI(model: string, maxTokens: number, effort: "minimal" | "low" | "medium") {
    const body: any = {
      model,
      max_completion_tokens: maxTokens,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: dynamic },
      ],
    };
    // reasoning_effort é suportado pelo gpt-5 e reduz drasticamente o gasto de tokens.
    if (model.startsWith("gpt-5")) body.reasoning_effort = effort;
    const r = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(body),
    });
    return r;
  }

  // Estratégia: minimal→low→fallback mini. Sempre garantir uma resposta.
  const attempts: Array<{ model: string; tokens: number; effort: "minimal" | "low" | "medium" }> = [
    { model: OPENAI_MODEL, tokens: baseTokens, effort: "minimal" },
    { model: OPENAI_MODEL, tokens: MAX_TOKENS_RETRY, effort: "low" },
    { model: OPENAI_FALLBACK_MODEL, tokens: MAX_TOKENS_RETRY, effort: "minimal" },
  ];

  let raw = "";
  let finishReason = "";
  let lastUsage: any = null;
  let lastStatus = 0;
  for (const a of attempts) {
    const res = await callOpenAI(a.model, a.tokens, a.effort);
    if (!res.ok) {
      lastStatus = res.status;
      const errText = await res.text().catch(() => "");
      console.error("openai_error", a.model, res.status, errText.slice(0, 300));
      continue;
    }
    const json: any = await res.json();
    raw = json.choices?.[0]?.message?.content ?? "";
    finishReason = json.choices?.[0]?.finish_reason ?? "";
    lastUsage = json.usage;
    const candidate = (extractBlock(raw, "assistant_response") || raw).trim();
    if (candidate) break;
    console.warn("empty_reply_attempt", { model: a.model, effort: a.effort, finishReason, usage: lastUsage });
  }
  const latencyMs = Date.now() - started;

  let reply = (extractBlock(raw, "assistant_response") || raw).trim();
  if (!reply) {
    // Último recurso: nunca deixar o usuário sem resposta.
    console.error("empty_reply_final", { finishReason, usage: lastUsage, status: lastStatus });
    reply = "Estou aqui com você. Respire fundo comigo por um instante — o que você está sentindo agora?";
  }
  reply = enforcePortugueseGenderAgreement(reply, userMessage);

  const newSummary = extractBlock(raw, "conversation_summary");
  const ALLOWED = ["agora", "pausa", "dormir", "desestressar", "relaxar", "ansiedade", "foco"] as const;
  const rawRec = extractBlock(raw, "recommended_activity").toLowerCase().replace(/[^a-z]/g, "");
  const recommendedCategory = (ALLOWED as readonly string[]).includes(rawRec) ? rawRec : null;

  if (newSummary) {
    await supabase.from("assistant_summaries").upsert({
      user_id: userId,
      summary: newSummary.slice(0, 4000),
      behavioral_summary: sumRow?.behavioral_summary ?? "",
      updated_at: new Date().toISOString(),
    });
  }

  const secondsToAdd = Math.max(1, Math.min(120, opts.clientSeconds ?? Math.ceil(latencyMs / 1000)));
  const day = brasiliaToday();
  await (await serviceDb()).from("assistant_usage").upsert({
    user_id: userId,
    day_br: day,
    seconds_used: usage.seconds_used + secondsToAdd,
    message_count: usage.message_count + 1,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id,day_br" });

  const logEntry = await inferBehavioralLog(userMessage, reply);
  await supabase.from("logs").insert({ user_id: userId, ...logEntry, recommended_activity: recommendedCategory ?? logEntry.recommended_activity });

  const newUsed = usage.seconds_used + secondsToAdd;
  await trackServerEvent(supabase, userId, "assistant_message", "assistant", mode, {
    plan,
    seconds_added: secondsToAdd,
    seconds_used: newUsed,
    message_count: usage.message_count + 1,
    latency_ms: latencyMs,
    recommended_category: recommendedCategory ?? null,
    limit_reached: newUsed >= DAILY_LIMIT_SECONDS,
    user_chars: userMessage.length,
    reply_chars: reply.length,
  });
  return {
    reply,
    recommendedCategory,
    apiKey,
    secondsUsed: newUsed,
    secondsRemaining: Math.max(0, DAILY_LIMIT_SECONDS - newUsed),
    dailyLimitSeconds: DAILY_LIMIT_SECONDS,
    limitReached: newUsed >= DAILY_LIMIT_SECONDS,
  };
}

const sendInput = z.object({
  message: z.string().min(1).max(2000),
  mode: z.enum(["text", "voice"]).default("text"),
  clientSeconds: z.number().int().min(0).max(600).optional(),
});

export const sendAssistantMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => sendInput.parse(raw))
  .handler(async ({ data, context }) => {
    const result = await runAssistantTurn({
      supabase: context.supabase,
      userId: context.userId,
      userMessage: data.message,
      mode: data.mode,
      clientSeconds: data.clientSeconds,
    });
    if ("error" in result) return result;
    const { apiKey: _k, ...rest } = result;
    void _k;
    return rest;
  });

const voiceInput = z.object({
  audioBase64: z.string().min(10),
  audioMime: z.string().default("audio/webm"),
  voice: z.enum(["feminina", "masculina"]).default("feminina"),
  clientSeconds: z.number().int().min(1).max(600),
});

// Voice map: vozes mais naturais/humanas do gpt-4o-mini-tts
const VOICE_MAP: Record<"feminina" | "masculina", string> = {
  feminina: "coral", // quente, expressiva, soa humana
  masculina: "ash",  // calorosa, natural, menos robótica que onyx
};

export const sendAssistantVoice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => voiceInput.parse(raw))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const plan = await getPlan(supabase, userId);
    if (!canUseFeature(plan, "voiceAssistant")) {
      await trackServerEvent(supabase, userId, "assistant_blocked", "assistant", "voice", { reason: "plan", plan });
      return { error: "premium_required" as const };
    }
    const usage = await loadUsage(supabase, userId);
    if (usage.seconds_used >= DAILY_LIMIT_SECONDS) {
      await trackServerEvent(supabase, userId, "assistant_blocked", "assistant", "voice", {
        reason: "daily_limit", seconds_used: usage.seconds_used,
      });
      return { error: "limit_reached" as const, secondsUsed: usage.seconds_used, dailyLimitSeconds: DAILY_LIMIT_SECONDS };
    }
    await trackServerEvent(supabase, userId, "assistant_voice_recording", "assistant", "voice", {
      seconds: data.clientSeconds, voice: data.voice,
    });
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) return { error: "not_configured" as const };

    // 1) Transcribe with Whisper
    const bin = atob(data.audioBase64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    // Guard against near-empty recordings — Whisper often hallucinates a
    // random-language phrase from silence/noise.
    if (bytes.length < 4096) return { error: "empty_transcript" as const };
    const ext = data.audioMime.includes("mp4") ? "mp4"
      : data.audioMime.includes("wav") ? "wav"
      : data.audioMime.includes("mpeg") ? "mp3"
      : "webm";
    const audioBlob = new Blob([bytes], { type: data.audioMime });
    const form = new FormData();
    form.append("file", audioBlob, `voice.${ext}`);
    // Higher accuracy model + explicit language hint to avoid mis-detecting
    // short/quiet Portuguese audio as another language (e.g. Japanese).
    form.append("model", "gpt-4o-transcribe");
    form.append("language", "pt");
    form.append("prompt", "Transcreva em português do Brasil. Contexto: conversa de apoio emocional, ansiedade, respiração, calma.");
    form.append("temperature", "0");

    const stt = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
    });
    if (!stt.ok) {
      const t = await stt.text().catch(() => "");
      console.error("stt_error", stt.status, t.slice(0, 400));
      return { error: "stt_error" as const, status: stt.status };
    }
    const sttJson: any = await stt.json();
    const transcript: string = (sttJson.text ?? "").trim();
    if (!transcript) return { error: "empty_transcript" as const };

    // 2) Run same chat pipeline (voice mode → shorter tokens)
    const turn = await runAssistantTurn({
      supabase, userId, userMessage: transcript, mode: "voice", clientSeconds: data.clientSeconds,
    });
    if ("error" in turn) return { ...turn, transcript };

    // 3) TTS
    const tts = await fetch("https://api.openai.com/v1/audio/speech", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${turn.apiKey}` },
      body: JSON.stringify({
        model: "gpt-4o-mini-tts",
        voice: VOICE_MAP[data.voice],
        input: turn.reply,
        response_format: "mp3",
        speed: 1.05,
        instructions: "Voz humana, calorosa e acolhedora, em português do Brasil falado naturalmente (como uma pessoa real conversando com um amigo, NÃO como um narrador ou locutor). Tom empático, íntimo e conversacional, com leves variações naturais de entonação e respiração. Ritmo CONSTANTE e natural do início ao fim — jamais começar arrastado. Evite soar mecânico, monótono ou robótico. Pausas curtas apenas em vírgulas e pontos.",
      }),
    });
    if (!tts.ok) {
      const t = await tts.text().catch(() => "");
      console.error("tts_error", tts.status, t.slice(0, 400));
      return { error: "tts_error" as const, status: tts.status, transcript, reply: turn.reply };
    }
    const buf = new Uint8Array(await tts.arrayBuffer());
    let bStr = "";
    const chunk = 0x8000;
    for (let i = 0; i < buf.length; i += chunk) {
      bStr += String.fromCharCode(...buf.subarray(i, i + chunk));
    }
    const audioOut = btoa(bStr);

    return {
      transcript,
      reply: turn.reply,
      recommendedCategory: turn.recommendedCategory,
      audioBase64: audioOut,
      audioMime: "audio/mpeg",
      secondsUsed: turn.secondsUsed,
      secondsRemaining: turn.secondsRemaining,
      dailyLimitSeconds: turn.dailyLimitSeconds,
      limitReached: turn.limitReached,
    };
  });
