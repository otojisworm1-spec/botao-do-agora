import { useEffect } from "react";
import { useRouter } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import {
  initAnalytics,
  startSession,
  endSession,
  flushEvents,
  setTrackingEnabled,
  trackEvent,
  flushPendingEvents,
} from "@/lib/analytics";

/**
 * Boots the global tracker once (session lifecycle) and records navigation:
 * screen viewed, origin, destination and time spent on each screen.
 */
export function useAnalyticsBootstrap() {
  const router = useRouter();

  useEffect(() => {
    let disposeLifecycle: (() => void) | null = null;
    let screenEnteredAt = Date.now();
    let currentPath: string | null = null;

    const boot = () => {
      setTrackingEnabled(true);
      disposeLifecycle?.();
      disposeLifecycle = initAnalytics();
      startSession();
      flushPendingEvents();
    };

    const maybeTrackEmailConfirmation = (user: any) => {
      const confirmedAt = user?.email_confirmed_at ?? user?.confirmed_at;
      if (!confirmedAt) return;
      const key = `boa:email-confirmed:${user.id}`;
      if (window.localStorage.getItem(key)) return;
      window.localStorage.setItem(key, "1");
      if (Date.now() - new Date(confirmedAt).getTime() < 10 * 60 * 1000) {
        trackEvent("email_confirmed", "account");
      }
    };

    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) {
        boot();
        maybeTrackEmailConfirmation(data.session.user);
      }
    });

    const { data: authSub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN") {
        boot();
        maybeTrackEmailConfirmation(session?.user);
      }
      if (event === "SIGNED_OUT") {
        // `logout` itself is tracked in the sign-out handler, while the
        // session (and its bearer token) still exists.
        endSession();
        flushEvents();
        setTrackingEnabled(false);
      }
    });


    const unsubscribe = router.subscribe("onResolved", ({ fromLocation, toLocation }) => {
      const to = toLocation.pathname;
      const from = fromLocation?.pathname ?? null;

      if (currentPath && currentPath !== to) {
        trackEvent("screen_time", "navigation", currentPath, {
          screen: currentPath,
          seconds: Math.max(0, Math.round((Date.now() - screenEnteredAt) / 1000)),
        });
      }

      if (currentPath !== to) {
        currentPath = to;
        screenEnteredAt = Date.now();
        trackEvent("screen_viewed", "navigation", to, { screen: to, from, to });
      }
    });

    return () => {
      unsubscribe();
      authSub.subscription.unsubscribe();
      disposeLifecycle?.();
    };
  }, [router]);
}
