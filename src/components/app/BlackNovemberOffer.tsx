import { useEffect, useState } from "react";
import { BLACK_NOVEMBER_COPY, BLACK_NOVEMBER_END, isBlackNovember } from "@/lib/offers";

function useNow() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

export function BlackNovemberCountdown({ compact = false }: { compact?: boolean }) {
  const now = useNow();
  if (!now || !isBlackNovember(now)) return null;
  const diff = Math.max(0, BLACK_NOVEMBER_END.getTime() - now.getTime());
  const d = Math.floor(diff / 86400000);
  const h = Math.floor((diff / 3600000) % 24);
  const m = Math.floor((diff / 60000) % 60);
  const s = Math.floor((diff / 1000) % 60);
  const parts = [
    [d, "dias"],
    [h, "h"],
    [m, "min"],
    [s, "s"],
  ] as const;
  return (
    <div className={`rounded-xl bg-foreground text-background ${compact ? "px-3 py-2" : "px-4 py-3"} space-y-1`}>
      <div className="text-xs font-semibold uppercase tracking-wide">🖤 Black November · termina em</div>
      <div className="flex gap-2 font-mono text-lg font-bold">
        {parts.map(([v, l]) => (
          <span key={l}>
            {String(v).padStart(2, "0")}
            <span className="text-xs font-normal opacity-70 ml-0.5">{l}</span>
          </span>
        ))}
      </div>
      {!compact && <p className="text-xs opacity-80">{BLACK_NOVEMBER_COPY}</p>}
    </div>
  );
}

export function useIsBlackNovember() {
  const now = useNow();
  return now ? isBlackNovember(now) : isBlackNovember();
}
