import { trackEvents, upsertSession } from "@/lib/analytics.functions";

/**
 * Global client tracker.
 *
 * Rules:
 * - Nothing in the UI writes to the database directly; everything goes through `trackEvent`.
 * - Events are queued in memory and flushed asynchronously, so tracking never blocks rendering.
 * - Any failure is swallowed: analytics must never break a screen.
 */

export const APP_VERSION = (import.meta.env.VITE_APP_VERSION as string | undefined) ?? "1.0.0";

const SESSION_KEY = "boa:analytics-session";
const SESSION_START_KEY = "boa:analytics-session-start";
const FLUSH_DELAY_MS = 800;
const MAX_BATCH = 25;

export type TrackPayload = {
  event_name: string;
  event_category: string;
  event_subcategory?: string | null;
  metadata?: Record<string, unknown>;
  platform: string;
  app_version: string;
  timezone: string | null;
  country: string | null;
  session_id: string | null;
  occurred_at: string;
};

function detectPlatform(): string {
  if (typeof navigator === "undefined") return "web";
  const ua = navigator.userAgent.toLowerCase();
  if (/android/.test(ua)) return "android";
  if (/iphone|ipad|ipod/.test(ua)) return "ios";
  return "web";
}

function detectTimezone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? null;
  } catch {
    return null;
  }
}

function detectCountry(): string | null {
  if (typeof navigator === "undefined") return null;
  const tag = navigator.language ?? "";
  const region = tag.split("-")[1];
  return region ? region.toUpperCase() : null;
}

export function getSessionId(): string | null {
  if (typeof window === "undefined") return null;
  let id = window.sessionStorage.getItem(SESSION_KEY);
  if (!id) {
    id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `s_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    window.sessionStorage.setItem(SESSION_KEY, id);
    window.sessionStorage.setItem(SESSION_START_KEY, String(Date.now()));
  }
  return id;
}

function sessionStartedAt(): number {
  if (typeof window === "undefined") return Date.now();
  return Number(window.sessionStorage.getItem(SESSION_START_KEY) ?? Date.now());
}

export function sessionElapsedSeconds(): number {
  return Math.max(0, Math.round((Date.now() - sessionStartedAt()) / 1000));
}

/* ------------------------------------------------------------------ */
/* queue                                                               */
/* ------------------------------------------------------------------ */

let queue: TrackPayload[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let enabled = true;

/** Disable tracking (used before the user is authenticated). */
export function setTrackingEnabled(value: boolean) {
  enabled = value;
  if (!value) queue = [];
}

export function flushEvents(): void {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  if (queue.length === 0) return;
  const batch = queue.slice(0, MAX_BATCH);
  queue = queue.slice(MAX_BATCH);
  void trackEvents({ data: { events: batch } }).catch(() => {
    /* analytics must stay silent */
  });
  if (queue.length > 0) scheduleFlush();
}

function scheduleFlush() {
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    flushEvents();
  }, FLUSH_DELAY_MS);
}

/**
 * The one function the whole app uses to record behaviour.
 * Adding a new event never requires a schema or architecture change.
 */
export function trackEvent(
  event_name: string,
  event_category: string,
  event_subcategory?: string | null,
  metadata: Record<string, unknown> = {},
): void {
  if (typeof window === "undefined" || !enabled) return;
  try {
    queue.push({
      event_name,
      event_category,
      event_subcategory: event_subcategory ?? null,
      metadata,
      platform: detectPlatform(),
      app_version: APP_VERSION,
      timezone: detectTimezone(),
      country: detectCountry(),
      session_id: getSessionId(),
      occurred_at: new Date().toISOString(),
    });
    scheduleFlush();
  } catch {
    /* ignore */
  }
}

/* ------------------------------------------------------------------ */
/* pre-auth events (signup / login attempts)                           */
/* ------------------------------------------------------------------ */

const PENDING_KEY = "boa:analytics-pending";

/**
 * Events fired before a session exists (signup started, login attempt).
 * They are parked in sessionStorage and sent as soon as the user is signed in.
 */
export function trackPendingEvent(
  event_name: string,
  event_category: string,
  event_subcategory: string | null = null,
  metadata: Record<string, unknown> = {},
): void {
  if (typeof window === "undefined") return;
  try {
    const list = JSON.parse(window.sessionStorage.getItem(PENDING_KEY) ?? "[]");
    list.push({
      event_name,
      event_category,
      event_subcategory,
      metadata,
      occurred_at: new Date().toISOString(),
    });
    window.sessionStorage.setItem(PENDING_KEY, JSON.stringify(list.slice(-20)));
  } catch {
    /* ignore */
  }
}

export function flushPendingEvents(): void {
  if (typeof window === "undefined" || !enabled) return;
  try {
    const raw = window.sessionStorage.getItem(PENDING_KEY);
    if (!raw) return;
    window.sessionStorage.removeItem(PENDING_KEY);
    for (const e of JSON.parse(raw) as any[]) {
      queue.push({
        event_name: e.event_name,
        event_category: e.event_category,
        event_subcategory: e.event_subcategory ?? null,
        metadata: e.metadata ?? {},
        platform: detectPlatform(),
        app_version: APP_VERSION,
        timezone: detectTimezone(),
        country: detectCountry(),
        session_id: getSessionId(),
        occurred_at: e.occurred_at ?? new Date().toISOString(),
      });
    }
    scheduleFlush();
  } catch {
    /* ignore */
  }
}

/* ------------------------------------------------------------------ */
/* session lifecycle                                                   */
/* ------------------------------------------------------------------ */

let sessionBooted = false;

export function startSession(): void {
  if (typeof window === "undefined" || sessionBooted || !enabled) return;
  sessionBooted = true;
  const id = getSessionId();
  if (!id) return;

  void upsertSession({
    data: {
      session_id: id,
      platform: detectPlatform(),
      app_version: APP_VERSION,
      timezone: detectTimezone(),
    },
  }).catch(() => {});

  trackEvent("app_opened", "session");
  trackEvent("session_started", "session");
}

export function endSession(): void {
  if (typeof window === "undefined" || !sessionBooted) return;
  const id = getSessionId();
  const duration = sessionElapsedSeconds();
  trackEvent("session_ended", "session", null, { duration_seconds: duration });
  trackEvent("app_closed", "session", null, { duration_seconds: duration });
  flushEvents();
  if (id) {
    void upsertSession({
      data: { session_id: id, duration_seconds: duration, ended: true },
    }).catch(() => {});
  }
}

/** Called once from the root route. */
export function initAnalytics(): () => void {
  if (typeof window === "undefined") return () => {};
  startSession();

  const onHidden = () => {
    if (document.visibilityState === "hidden") {
      flushEvents();
    }
  };
  const onPageHide = () => endSession();

  document.addEventListener("visibilitychange", onHidden);
  window.addEventListener("pagehide", onPageHide);

  return () => {
    document.removeEventListener("visibilitychange", onHidden);
    window.removeEventListener("pagehide", onPageHide);
  };
}
