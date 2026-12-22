import { useEffect, useRef, useState } from "react";

/**
 * Minimalist timed pause between activities: only the admin text and a
 * countdown. No audio, no controls. The remaining time is derived from a
 * wall-clock target so background tabs / timer throttling can't stretch it.
 */
export function IntervalStepView({
  text,
  durationSeconds,
  paused = false,
  onDone,
}: {
  paused?: boolean;
  text: string;
  durationSeconds: number;
  onDone: () => void;
}) {
  const [remaining, setRemaining] = useState(durationSeconds);
  const doneRef = useRef(false);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    doneRef.current = false;
    setRemaining(durationSeconds);
    // Elapsed time only accumulates while not paused, so resume continues exactly.
    let leftMs = durationSeconds * 1000;
    let last = Date.now();

    const tick = () => {
      const now = Date.now();
      if (!pausedRef.current) leftMs -= now - last;
      last = now;
      const left = Math.max(0, Math.ceil(leftMs / 1000));
      setRemaining(left);
      if (left <= 0 && !doneRef.current) {
        doneRef.current = true;
        window.clearInterval(id);
        onDone();
      }
    };

    const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
  }, [durationSeconds, text]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex min-h-56 flex-col items-center justify-center gap-6 px-4 py-6">
      {text && (
        <p className="text-center text-xl leading-relaxed text-foreground">{text}</p>
      )}
      <span
        key={remaining}
        className="animate-in fade-in zoom-in-95 duration-300 text-6xl font-semibold tabular-nums text-primary"
      >
        {remaining}
      </span>
    </div>
  );
}
