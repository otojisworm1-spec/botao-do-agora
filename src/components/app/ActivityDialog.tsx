import { useCallback, useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Volume2, VolumeX, RotateCcw } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { recordFeedback } from "@/lib/activities.functions";

export type ActivityPayload = { activity: { id: string; title: string; body: string }; eventId: string | null };

function pickPtVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  const pt = voices.filter(v => v.lang?.toLowerCase().startsWith("pt"));
  if (pt.length === 0) return null;
  const preferred = [
    /google.*português.*brasil/i, /google.*portuguese.*brazil/i,
    /microsoft.*(francisca|antonio|thalita|daniel|maria).*(online|natural)/i,
    /natural/i, /neural/i, /online/i, /google/i, /microsoft/i,
  ];
  for (const re of preferred) {
    const found = pt.find(v => re.test(v.name));
    if (found) return found;
  }
  return pt.find(v => /pt-BR/i.test(v.lang)) ?? pt[0];
}

export function ActivityDialog({
  open,
  onOpenChange,
  payload,
  onFinished,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  payload: ActivityPayload | null;
  onFinished: () => void;
}) {
  const [muted, setMuted] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(40);
  const feedback = useServerFn(recordFeedback);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const speak = useCallback(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (!payload) return;
    window.speechSynthesis.cancel();
    if (mutedRef.current) return;
    const u = new SpeechSynthesisUtterance(`${payload.activity.title}. ${payload.activity.body}`);
    u.lang = "pt-BR";
    u.rate = 0.92;
    u.pitch = 1.02;
    u.volume = 1;
    const v = pickPtVoice();
    if (v) u.voice = v;
    setTimeout(() => window.speechSynthesis.speak(u), 120);
  }, [payload]);

  // Speak once when opening or when payload changes (NOT when muted toggles)
  useEffect(() => {
    if (!open || !payload) return;
    setSecondsLeft(40);
    setMuted(false);
    // Ensure voices are loaded (some browsers populate asynchronously)
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      if (window.speechSynthesis.getVoices().length === 0) {
        const handler = () => { speak(); window.speechSynthesis.onvoiceschanged = null; };
        window.speechSynthesis.onvoiceschanged = handler;
      }
    }
    speak();
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, [open, payload, speak]);

  // Mute toggle: only pause/resume voice, don't restart
  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (next) {
      window.speechSynthesis.cancel();
    }
    // If unmuting, do nothing — user can press refresh to hear again
  };

  const restartVoice = () => {
    // Restart voice from the top; keeps mute off and does not touch timer
    setMuted(false);
    mutedRef.current = false;
    speak();
  };

  // Timer (independent of voice state)
  useEffect(() => {
    if (!open || secondsLeft <= 0) return;
    const t = setTimeout(() => setSecondsLeft(s => s - 1), 1000);
    return () => clearTimeout(t);
  }, [open, secondsLeft]);

  if (!payload) return null;
  const canFinish = secondsLeft <= 0;

  const handleFinish = async () => {
    if (payload.eventId) {
      await feedback({ data: { eventId: payload.eventId, success: true } }).catch(console.error);
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    onOpenChange(false);
    onFinished();
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v && typeof window !== "undefined") window.speechSynthesis?.cancel(); onOpenChange(v); }}>
      <DialogContent className="max-w-xl">
        <div className="absolute right-12 top-4 flex items-center gap-2">
          <button
            type="button"
            aria-label="Ouvir novamente"
            onClick={restartVoice}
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
        <DialogHeader>
          <DialogTitle className="text-xl pr-24">{payload.activity.title}</DialogTitle>
        </DialogHeader>
        <p className="text-foreground leading-relaxed whitespace-pre-line">{payload.activity.body}</p>
        <div className="flex justify-center pt-2">
          <Button
            size="lg"
            disabled={!canFinish}
            onClick={handleFinish}
            className="rounded-full px-8"
          >
            {canFinish ? "Atividade concluída" : `Concluir em ${secondsLeft}s`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
