import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { getProfile } from "@/lib/activities.functions";
import { pickMessage, messageCount, type MessageKind } from "@/lib/greetings";

const SEED_KEY = "boa:msg-seed";

/** One rotation seed per app open (per tab session), never repeating the previous one. */
function sessionSeed(): number {
  if (typeof window === "undefined") return 0;
  const cached = window.sessionStorage.getItem(SEED_KEY);
  if (cached) return Number(cached);
  const prev = Number(window.localStorage.getItem(SEED_KEY) ?? "-1");
  let seed = Math.floor(Math.random() * 1000);
  if (seed === prev) seed += 1;
  window.sessionStorage.setItem(SEED_KEY, String(seed));
  window.localStorage.setItem(SEED_KEY, String(seed));
  return seed;
}

export function useUsername(): string | null {
  const { data } = useQuery({
    queryKey: ["profile"],
    queryFn: () => getProfile(),
    staleTime: 5 * 60 * 1000,
  });
  const p: any = data?.profile;
  return (p?.username as string | null) ?? (p?.first_name as string | null) ??
    (typeof p?.full_name === "string" ? p.full_name.trim().split(/\s+/)[0] : null) ?? null;
}

/** Rotating personalized message. `offset` lets several spots on one screen differ. */
export function useGreeting(kind: MessageKind, offset = 0): string {
  const name = useUsername();
  return useMemo(
    () => pickMessage(kind, name, sessionSeed() + offset * (messageCount(kind) + 1)),
    [kind, name, offset],
  );
}
