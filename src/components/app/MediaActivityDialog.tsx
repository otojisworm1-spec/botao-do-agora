import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Volume2, VolumeX, RotateCcw, Check, Pause, Play, Download } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { completeMediaActivity } from "@/lib/media-activities.functions";
import { getSharedAudio, resolvePlaybackRate, stopSharedAudio } from "@/lib/audio-player";
import { trackEvent } from "@/lib/analytics";
import { IntervalStepView } from "@/components/app/IntervalStepView";

export type TimelineSegment = { text: string; start: number; end: number; pauseAfterMs?: number };

export type FlowStep =
  | {
      kind?: "activity";
      order: number;
      title: string;
      audioUrl: string;
      segments: TimelineSegment[];
      /** Admin-configured playback rate for this activity; null falls back to 1.0. */
      playbackSpeed?: number | null;
    }
  | {
      kind: "interval";
      order: number;
      intervalId: string;
      title: string;
      text: string;
      durationSeconds: number;
      subcategoryId?: string | null;
    }
  | {
      kind: "pdf";
      order: number;
      pdfId: string;
      title: string;
      description: string;
      url: string;
    };


export type MediaActivityPayload = {
  title: string;
  eventId: string | null;
  steps: FlowStep[];
  /** Free-form context (flow slug, entry point) forwarded to analytics. */
  meta?: Record<string, unknown>;
};

/**
 * Plays a whole activity flow as one continuous experience: each step is a
 * separate audio, but transitions happen automatically and are invisible to
 * the user.
 */
export function MediaActivityDialog({
  open,
  onOpenChange,
  payload,
  onFinished,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  payload: MediaActivityPayload | null;
  onFinished: () => void;
}) {
  const [muted, setMuted] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [current, setCurrent] = useState(0);
  const [ended, setEnded] = useState(false);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  /** Pending silence between segments: when it ends and what resumes it. */
  const gapRef = useRef<{ endAt: number; remaining: number } | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mutedRef = useRef(false);
  const pausedSegmentsRef = useRef(new Set<number>());
  const pauseTimerRef = useRef<number | null>(null);
  const startedAtRef = useRef<number>(0);
  const finishedRef = useRef(false);
  const complete = useServerFn(completeMediaActivity);

  const meta = payload?.meta ?? {};
  const track = (name: string, extra: Record<string, unknown> = {}) =>
    trackEvent(name, "activity", (meta as any).flow_slug ?? null, {
      title: payload?.title ?? null,
      event_id: payload?.eventId ?? null,
      ...meta,
      ...extra,
    });

  const steps = payload?.steps ?? [];
  const step = steps[stepIndex] ?? null;
  const isInterval = step?.kind === "interval";
  const activityStep = step && (step.kind === undefined || step.kind === "activity") ? step : null;
  const intervalStep = step && step.kind === "interval" ? step : null;
  const pdfStep = step && step.kind === "pdf" ? step : null;
  const countOf = (s: FlowStep) => (s.kind === "interval" || s.kind === "pdf" ? 1 : s.segments.length);
  const segments = activityStep?.segments ?? [];
  const totalSegments = steps.reduce((sum, s) => sum + countOf(s), 0);
  const playedBefore = steps.slice(0, stepIndex).reduce((sum, s) => sum + countOf(s), 0);

  useEffect(() => {
    if (!open) return;
    setPaused(false);
    pausedRef.current = false;
    gapRef.current = null;
    if (pauseTimerRef.current !== null) {
      window.clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
    setMuted(false);
    mutedRef.current = false;
    pausedSegmentsRef.current.clear();
    setStepIndex(0);
    setCurrent(0);
    setEnded(false);
    setPaused(false);
    pausedRef.current = false;
    gapRef.current = null;
    startedAtRef.current = Date.now();
    finishedRef.current = false;
    track("activity_started");
  }, [open, payload]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open || !activityStep) return;
    const el = getSharedAudio();
    audioRef.current = el;
    if (!el) return;

    let cancelled = false;
    const rate = resolvePlaybackRate(activityStep.playbackSpeed);
    pausedSegmentsRef.current.clear();
    setCurrent(0);
    el.pause();
    el.muted = false;
    el.defaultPlaybackRate = rate;
    el.playbackRate = rate;
    el.src = activityStep.audioUrl;
    el.load();


    const attempt = () => {
      if (cancelled || mutedRef.current || pausedRef.current || gapRef.current) return;
      el.play().catch(() => {});
    };
    const onTime = () => {
      const t = el.currentTime;
      let idx = 0;
      for (let i = 0; i < segments.length; i++) if (t >= segments[i].start - 0.05) idx = i;
      setCurrent(idx);
      const segment = segments[idx];
      const hasNext = idx < segments.length - 1;
      if (
        hasNext &&
        segment?.pauseAfterMs &&
        segment.pauseAfterMs > 0 &&
        t >= segment.end - 0.05 &&
        !pausedSegmentsRef.current.has(idx)
      ) {
        pausedSegmentsRef.current.add(idx);
        el.pause();
        gapRef.current = { endAt: Date.now() + segment.pauseAfterMs, remaining: segment.pauseAfterMs };
        pauseTimerRef.current = window.setTimeout(() => {
          pauseTimerRef.current = null;
          gapRef.current = null;
          if (!cancelled && !mutedRef.current && !pausedRef.current) el.play().catch(() => {});
        }, segment.pauseAfterMs);
      }
    };
    const onEnded = () => {
      if (cancelled) return;
      track("activity_step_completed", { step_index: stepIndex, step_title: step.title });
      if (stepIndex < steps.length - 1) {
        // smooth, automatic hand-off to the next step of the flow
        window.setTimeout(() => {
          if (!cancelled) setStepIndex((i) => i + 1);
        }, 700);
      } else {
        track("activity_audio_ended", {
          duration_seconds: Math.round((Date.now() - startedAtRef.current) / 1000),
        });
        setEnded(true);
      }
    };

    attempt();
    el.addEventListener("loadeddata", attempt);
    el.addEventListener("canplay", attempt);
    el.addEventListener("timeupdate", onTime);
    el.addEventListener("ended", onEnded);
    const t = window.setTimeout(attempt, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(t);
      if (pauseTimerRef.current !== null) {
        window.clearTimeout(pauseTimerRef.current);
        pauseTimerRef.current = null;
      }
      el.removeEventListener("loadeddata", attempt);
      el.removeEventListener("canplay", attempt);
      el.removeEventListener("timeupdate", onTime);
      el.removeEventListener("ended", onEnded);
    };
  }, [open, payload, stepIndex]); // eslint-disable-line react-hooks/exhaustive-deps

  // Interval steps have no audio: make sure nothing keeps playing behind them.
  useEffect(() => {
    if (!open || !intervalStep) return;
    stopSharedAudio();
    track("interval_started", {
      step_index: stepIndex,
      interval_id: intervalStep.intervalId,
      duration_seconds: intervalStep.durationSeconds,
      subcategory_id: intervalStep.subcategoryId ?? null,
    });
  }, [open, payload, stepIndex]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => stopSharedAudio(), []);

  if (!payload || steps.length === 0) return null;

  const onIntervalDone = () => {
    if (intervalStep) {
      track("interval_completed", {
        step_index: stepIndex,
        interval_id: intervalStep.intervalId,
        duration_seconds: intervalStep.durationSeconds,
        subcategory_id: intervalStep.subcategoryId ?? null,
      });
    }
    if (stepIndex < steps.length - 1) setStepIndex((i) => i + 1);
    else setEnded(true);
  };


  const stopAudio = () => stopSharedAudio();

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    mutedRef.current = next;
    const el = audioRef.current;
    if (!el) return;
    track(next ? "activity_audio_muted" : "activity_audio_unmuted", { step_index: stepIndex });
    if (next) el.pause();
    else if (!pausedRef.current && !gapRef.current) el.play().catch(() => {});
  };

  /** Freezes audio, text and timers in place; resume continues from the same point. */
  const togglePause = () => {
    const next = !paused;
    setPaused(next);
    pausedRef.current = next;
    track(next ? "activity_paused" : "activity_resumed", { step_index: stepIndex });
    const el = audioRef.current;
    if (next) {
      el?.pause();
      if (pauseTimerRef.current !== null && gapRef.current) {
        window.clearTimeout(pauseTimerRef.current);
        pauseTimerRef.current = null;
        gapRef.current.remaining = Math.max(0, gapRef.current.endAt - Date.now());
      }
      return;
    }
    if (!activityStep || !el) return;
    if (gapRef.current) {
      const ms = gapRef.current.remaining;
      gapRef.current.endAt = Date.now() + ms;
      pauseTimerRef.current = window.setTimeout(() => {
        pauseTimerRef.current = null;
        gapRef.current = null;
        if (!mutedRef.current && !pausedRef.current) el.play().catch(() => {});
      }, ms);
    } else if (!mutedRef.current && !el.ended) {
      el.play().catch(() => {});
    }
  };

  const replay = () => {
    track("activity_audio_replayed", { step_index: stepIndex });
    setPaused(false);
    pausedRef.current = false;
    gapRef.current = null;
    if (pauseTimerRef.current !== null) {
      window.clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
    setMuted(false);
    mutedRef.current = false;
    setEnded(false);
    pausedSegmentsRef.current.clear();
    if (pauseTimerRef.current !== null) {
      window.clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = 0;
    el.playbackRate = resolvePlaybackRate(activityStep?.playbackSpeed);
    el.play().catch(() => {});
  };

  const finish = async () => {
    finishedRef.current = true;
    track("activity_completed", {
      duration_seconds: Math.round((Date.now() - startedAtRef.current) / 1000),
      steps_total: steps.length,
    });
    stopAudio();
    onOpenChange(false);
    if (payload.eventId) {
      await complete({ data: { eventId: payload.eventId } }).catch(console.error);
    }
    stopAudio();
    onFinished();
    window.dispatchEvent(new CustomEvent("bda:activity-finished"));
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) {
          stopAudio();
          if (!finishedRef.current) {
            finishedRef.current = true;
            if (intervalStep) {
              track("interval_abandoned", {
                step_index: stepIndex,
                interval_id: intervalStep.intervalId,
                duration_seconds: intervalStep.durationSeconds,
                subcategory_id: intervalStep.subcategoryId ?? null,
              });
            }
            track("activity_abandoned", {
              duration_seconds: Math.round((Date.now() - startedAtRef.current) / 1000),
              step_index: stepIndex,
              segment_index: current,
            });
          }

        }
        onOpenChange(v);
      }}
    >
      <DialogContent className="max-w-xl bg-background">
        {!pdfStep && (
          <div className="absolute right-12 top-4 flex items-center gap-2">
            <button
              type="button"
              aria-label={paused ? "Continuar" : "Pausar"}
              onClick={togglePause}
              disabled={ended}
              className="rounded-sm opacity-70 hover:opacity-100 transition-opacity disabled:opacity-30"
            >
              {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            </button>
          </div>
        )}
        {activityStep && (
          <div className="absolute right-20 top-4 flex items-center gap-2">
            <button
              type="button"
              aria-label="Ouvir novamente"
              onClick={replay}
              className="rounded-sm opacity-70 hover:opacity-100 transition-opacity"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label={muted ? "Ativar som" : "Silenciar"}
              onClick={toggleMute}
              className="rounded-sm opacity-70 hover:opacity-100 transition-opacity"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>
        )}

        <DialogHeader>
          <DialogTitle className="text-xl pr-28">{payload.title}</DialogTitle>
        </DialogHeader>

        {intervalStep ? (
          <IntervalStepView
            key={`${stepIndex}-${intervalStep.intervalId}`}
            text={intervalStep.text}
            durationSeconds={intervalStep.durationSeconds}
            paused={paused}
            onDone={onIntervalDone}
          />
        ) : pdfStep ? (
          <div className="space-y-3">
            {pdfStep.description && <p className="text-sm text-muted-foreground">{pdfStep.description}</p>}
            <iframe src={pdfStep.url} title={pdfStep.title} className="h-[55vh] w-full rounded-lg border" />
            <div className="flex justify-between gap-2">
              <a href={pdfStep.url} download target="_blank" rel="noreferrer">
                <Button variant="outline" size="sm" className="gap-2"><Download className="h-4 w-4" />Baixar PDF</Button>
              </a>
              {!ended && (
                <Button size="sm" onClick={() => (stepIndex < steps.length - 1 ? setStepIndex((i) => i + 1) : setEnded(true))}>
                  Continuar
                </Button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex min-h-40 items-center justify-center px-2 py-4">
            <p
              key={`${stepIndex}-${current}`}
              className="animate-in fade-in duration-500 text-center text-xl leading-relaxed text-foreground"
            >
              {segments[current]?.text ?? ""}
            </p>
          </div>
        )}

        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-muted-foreground">
            {playedBefore + (isInterval ? 1 : current + 1)}/{totalSegments}
          </span>
          <Button onClick={finish} disabled={!ended} className="rounded-full px-6 gap-2">
            <Check className="h-4 w-4" />
            {ended ? "Atividade concluída" : paused ? "Pausado" : isInterval ? "Aguarde…" : pdfStep ? "Lendo…" : "Ouvindo…"}
          </Button>
        </div>

      </DialogContent>
    </Dialog>
  );
}
