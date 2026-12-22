// Server-only generation layer.
// The rest of the app never talks to a TTS vendor directly — it only reads
// `activity_items` rows. Swapping ElevenLabs for another provider means
// implementing `TtsProvider` here; the DB shape and the app stay untouched.

export type ScriptPart = { text: string; pauseMs: number };
export type TimelineSegment = { text: string; start: number; end: number };
export type Timeline = { segments: TimelineSegment[] };

export type TtsResult = {
  audio: Uint8Array;
  /** null when the provider returned no alignment data */
  alignment: { characters: string[]; starts: number[]; ends: number[] } | null;
};

export type TtsProvider = {
  id: string;
  synthesize(input: {
    ssmlText: string;
    voiceId: string;
    modelId: string;
    /** ISO-639-1 code forced on the model (pt, en, es…) so it stops guessing */
    languageCode?: string;
    settings: { stability: number; similarity: number; style: number; speed: number };
  }): Promise<TtsResult>;
  transcribeWithTimestamps(input: {
    audio: Uint8Array;
    modelId: string;
    languageCode?: string;
  }): Promise<{ words: { text: string; start: number; end: number }[] }>;
};

/* ------------------------------------------------------------------ */
/* Script parsing: "Respire fundo. (4s)" -> text + pause instruction    */
/* ------------------------------------------------------------------ */

const PAUSE_RE = /\((\d+(?:[.,]\d+)?)\s*s\)/gi;

export function parseScript(raw: string): ScriptPart[] {
  const parts: ScriptPart[] = [];

  for (const block of raw.split(/\n+/)) {
    const line = block.trim();
    if (!line) continue;

    let cursor = 0;
    let buffer = "";
    PAUSE_RE.lastIndex = 0;
    let m: RegExpExecArray | null;

    while ((m = PAUSE_RE.exec(line)) !== null) {
      buffer += line.slice(cursor, m.index);
      cursor = m.index + m[0].length;
      const seconds = Number(m[1].replace(",", "."));
      const text = buffer.trim();
      buffer = "";
      if (text) parts.push({ text, pauseMs: Math.round(seconds * 1000) });
      else if (parts.length > 0) parts[parts.length - 1].pauseMs += Math.round(seconds * 1000);
    }

    const tail = (buffer + line.slice(cursor)).trim();
    if (tail) parts.push({ text: tail, pauseMs: 0 });
  }

  return parts;
}

/**
 * Builds the string sent to the provider plus the char range of each part.
 * `sentencePauseMs` adds an automatic silence between consecutive parts that
 * have no explicit (Ns) marker — the calm-pacing knob.
 */
export function buildSsml(parts: ScriptPart[], sentencePauseMs = 0) {
  let out = "";
  const ranges: { start: number; end: number }[] = [];
  parts.forEach((p, i) => {
    const start = out.length;
    out += p.text;
    ranges.push({ start, end: out.length });
    const isLast = i === parts.length - 1;
    const pause = p.pauseMs > 0 ? p.pauseMs : isLast ? 0 : sentencePauseMs;
    if (pause > 0) out += ` <break time="${(pause / 1000).toFixed(1)}s" /> `;
    else if (!isLast) out += " ";
  });
  return { ssmlText: out, ranges };
}

/* ------------------------------------------------------------------ */
/* Timeline builders                                                    */
/* ------------------------------------------------------------------ */

export function timelineFromAlignment(
  parts: ScriptPart[],
  ranges: { start: number; end: number }[],
  alignment: { characters: string[]; starts: number[]; ends: number[] },
): Timeline | null {
  const n = alignment.characters.length;
  if (n === 0 || alignment.starts.length !== n || alignment.ends.length !== n) return null;

  const segments: TimelineSegment[] = [];
  for (let i = 0; i < parts.length; i++) {
    const r = ranges[i];
    if (r.start >= n) return null;
    const endIdx = Math.min(r.end, n) - 1;
    if (endIdx < r.start) return null;
    segments.push({
      text: parts[i].text,
      start: round3(alignment.starts[r.start]),
      end: round3(alignment.ends[endIdx]),
    });
  }
  return { segments };
}

export function timelineFromWords(
  parts: ScriptPart[],
  words: { text: string; start: number; end: number }[],
): Timeline {
  const clean = words.filter((w) => w.text.trim().length > 0);
  const counts = parts.map((p) => Math.max(1, p.text.trim().split(/\s+/).length));
  const total = counts.reduce((a, b) => a + b, 0);

  const segments: TimelineSegment[] = [];
  let cursor = 0;
  parts.forEach((p, i) => {
    const share = Math.max(1, Math.round((counts[i] / total) * clean.length));
    const slice = clean.slice(cursor, Math.min(cursor + share, clean.length));
    cursor += share;
    const start = slice[0]?.start ?? segments[segments.length - 1]?.end ?? 0;
    const end = slice[slice.length - 1]?.end ?? start + 1;
    segments.push({ text: p.text, start: round3(start), end: round3(end) });
  });
  return { segments };
}

function round3(v: number) {
  return Math.round((Number.isFinite(v) ? v : 0) * 1000) / 1000;
}

/* ------------------------------------------------------------------ */
/* ElevenLabs implementation                                            */
/* ------------------------------------------------------------------ */

const EL_BASE = "https://api.elevenlabs.io/v1";

function requireKey(): string {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) throw new Error("ElevenLabs não está conectada a este projeto.");
  return key;
}

export const elevenLabsProvider: TtsProvider = {
  id: "elevenlabs",

  async synthesize({ ssmlText, voiceId, modelId, languageCode, settings }) {
    const res = await fetch(
      `${EL_BASE}/text-to-speech/${encodeURIComponent(voiceId)}/with-timestamps?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: { "xi-api-key": requireKey(), "Content-Type": "application/json" },
        body: JSON.stringify({
          text: ssmlText,
          model_id: modelId,
          // Only turbo/flash models accept language_code; multilingual_v2 rejects it.
          ...(languageCode && /turbo|flash/.test(modelId) ? { language_code: languageCode } : {}),
          voice_settings: {
            stability: settings.stability,
            similarity_boost: settings.similarity,
            style: settings.style,
            use_speaker_boost: true,
            speed: settings.speed,
          },
        }),
      },
    );


    if (!res.ok) {
      const body = await res.text().catch(() => "");
      if (res.status === 402 && body.includes("paid_plan_required")) {
        throw new Error(
          "Esta voz é da Biblioteca da ElevenLabs e exige plano pago. " +
            "Use um Voice ID padrão (pré-instalado) em Vozes — ex.: Sarah EXAVITQu4vr4xnSDxMaL, " +
            "Laura FGY2WhTYpPnrIDTdsKH5, George JBFqnCBsd6RMkjVDRZzb, Brian nPczCjzI2devNBz1zQrb — " +
            "ou faça upgrade da conta ElevenLabs.",
        );
      }
      throw new Error(`ElevenLabs [${res.status}]: ${body.slice(0, 400)}`);
    }


    const json = (await res.json()) as {
      audio_base64?: string;
      alignment?: {
        characters?: string[];
        character_start_times_seconds?: number[];
        character_end_times_seconds?: number[];
      } | null;
      normalized_alignment?: {
        characters?: string[];
        character_start_times_seconds?: number[];
        character_end_times_seconds?: number[];
      } | null;
    };

    if (!json.audio_base64) throw new Error("ElevenLabs não retornou áudio.");
    const audio = base64ToBytes(json.audio_base64);

    const a = json.alignment ?? json.normalized_alignment ?? null;
    const alignment =
      a?.characters && a.character_start_times_seconds && a.character_end_times_seconds
        ? {
            characters: a.characters,
            starts: a.character_start_times_seconds,
            ends: a.character_end_times_seconds,
          }
        : null;

    return { audio, alignment };
  },

  async transcribeWithTimestamps({ audio, modelId, languageCode }) {
    const form = new FormData();
    form.append("file", new Blob([audio as BlobPart], { type: "audio/mpeg" }), "activity.mp3");
    form.append("model_id", modelId);
    if (languageCode) form.append("language_code", languageCode);

    const res = await fetch(`${EL_BASE}/speech-to-text`, {
      method: "POST",
      headers: { "xi-api-key": requireKey() },
      body: form,
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`ElevenLabs Scribe [${res.status}]: ${body.slice(0, 400)}`);
    }
    const json = (await res.json()) as {
      words?: { text: string; start: number; end: number }[];
    };
    return { words: json.words ?? [] };
  },
};

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** ISO-639-3 code Scribe expects, derived from the app language code. */
export function sttLanguageCode(language: string): string | undefined {
  if (language.startsWith("pt")) return "por";
  if (language.startsWith("en")) return "eng";
  if (language.startsWith("es")) return "spa";
  return undefined;
}

/** ISO-639-1 code the TTS model expects, derived from the app language code. */
export function ttsLanguageCode(language: string): string | undefined {
  const base = language.slice(0, 2).toLowerCase();
  return ["pt", "en", "es"].includes(base) ? base : undefined;
}

/* ------------------------------------------------------------------ */
/* Translation (used only at authoring time)                            */
/* ------------------------------------------------------------------ */

export async function translateText(input: {
  text: string;
  from: string;
  to: string;
  model: string;
}): Promise<string> {
  // Direto na OpenAI (antes passava pelo gateway de IA da Lovable).
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("OPENAI_API_KEY ausente.");
  // Nomes no formato do antigo gateway ("provedor/modelo") usam o mesmo modelo do assistente.
  const model = input.model.includes("/") ? "gpt-5-mini" : input.model;

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: "system",
          content:
            "You translate guided relaxation scripts. Keep every pause marker such as (4s) exactly as-is and in the same position. Keep line breaks. Return only the translated script, no commentary.",
        },
        { role: "user", content: `Translate from ${input.from} to ${input.to}:\n\n${input.text}` },
      ],
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Tradução falhou [${res.status}]: ${body.slice(0, 300)}`);
  }
  const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const out = json.choices?.[0]?.message?.content?.trim();
  if (!out) throw new Error("Tradução vazia.");
  return out;
}
