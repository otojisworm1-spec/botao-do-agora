let shared: HTMLAudioElement | null = null;
let unlocked = false;

/**
 * Fallback playback rate used when an activity has no admin-configured speed.
 * Per-activity speeds come from `activity_items.playback_speed`.
 */
export const DEFAULT_ACTIVITY_PLAYBACK_RATE = 1.0;

/** Clamps an admin-configured rate to what browsers reliably support. */
export function resolvePlaybackRate(speed?: number | null) {
  const value = typeof speed === "number" && Number.isFinite(speed) ? speed : null;
  if (value === null) return DEFAULT_ACTIVITY_PLAYBACK_RATE;
  return Math.min(3, Math.max(0.25, value));
}

// ~50ms of silence (WAV), used only to unlock playback on the first user gesture.
const SILENCE =
  "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAgD4AAAB9AAACABAAZGF0YQAAAAA=";

/** Single audio element reused across activities so it can be unlocked on a user gesture. */
export function getSharedAudio(): HTMLAudioElement | null {
  if (typeof window === "undefined") return null;
  if (!shared) {
    shared = new Audio();
    shared.preload = "auto";
    // A source is required for play() to resolve during the unlock gesture.
    shared.src = SILENCE;
  }
  return shared;
}

export function isAudioUnlocked() {
  return unlocked;
}

/**
 * Must be called synchronously inside a click handler.
 * Browsers only allow programmatic playback later if the element
 * already played once during a user gesture.
 */
export function unlockAudio() {
  const el = getSharedAudio();
  if (!el) return;
  try {
    if (!el.src || el.src === "") el.src = SILENCE;
    el.muted = true;
    const p = el.play();
    const done = () => {
      unlocked = true;
      el.pause();
      el.currentTime = 0;
      el.muted = false;
    };
    if (p && typeof p.then === "function") {
      p.then(done).catch(() => {
        el.muted = false;
      });
    } else {
      done();
    }
  } catch {
    el.muted = false;
  }
}

/** Hard-stops playback: pauses and detaches the current source so nothing can resume. */
export function stopSharedAudio() {
  const el = shared;
  if (!el) return;
  try {
    el.pause();
    el.currentTime = 0;
    el.src = SILENCE;
    el.load();
  } catch {
    /* ignore */
  }
}

/** Admin-selectable playback speeds (0.50x → 1.50x). */
export const PLAYBACK_SPEEDS = [
  0.5, 0.6, 0.7, 0.75, 0.8, 0.9, 1.0, 1.1, 1.2, 1.25, 1.3, 1.4, 1.5,
];
