import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowLeft, Send, Sparkles, Mic, Square, MessageSquareText, AudioLines, Play } from "lucide-react";
import { getAssistantStatus, sendAssistantMessage, sendAssistantVoice } from "@/lib/assistant.functions";
import { AssistantLimitDialog } from "@/components/app/AssistantLimitDialog";
import { useAppDialogs } from "@/components/app/DialogsProvider";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/assistente")({
  component: AssistantePage,
});

type Msg = { role: "user" | "assistant"; content: string; recommendedCategory?: string | null };

const ACTIVITY_LABELS: Record<string, string> = {
  agora: "Fazer o Botão do Agora",
  pausa: "Dar uma pausa",
  dormir: "Atividade para dormir",
  desestressar: "Desestressar agora",
  relaxar: "Relaxar agora",
  ansiedade: "Aliviar a ansiedade",
  foco: "Recuperar o foco",
};
type VoiceChoice = "feminina" | "masculina";

function formatMinLeft(sec: number) {
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onloadend = () => {
      const s = r.result as string;
      resolve(s.split(",")[1] ?? "");
    };
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

function AssistantePage() {
  const nav = useNavigate();
  const { openVoiceAssistantLocked, openSpecificActivities, startActivity } = useAppDialogs();
  const send = useServerFn(sendAssistantMessage);
  const sendVoice = useServerFn(sendAssistantVoice);
  const { data: status, refetch } = useQuery({
    queryKey: ["assistant", "status"],
    queryFn: () => getAssistantStatus(),
  });

  const [mode, setMode] = useState<"text" | "voice">("text");
  const [voice, setVoice] = useState<VoiceChoice>(() => {
    if (typeof window === "undefined") return "feminina";
    return (localStorage.getItem("assistant_voice") as VoiceChoice) || "feminina";
  });
  useEffect(() => { localStorage.setItem("assistant_voice", voice); }, [voice]);

  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [limitOpen, setLimitOpen] = useState(false);

  const [recording, setRecording] = useState(false);
  const [recSecs, setRecSecs] = useState(0);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const startedAtRef = useRef<number>(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const recTickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => { scrollRef.current?.scrollTo({ top: 999999, behavior: "smooth" }); }, [messages]);

  useEffect(() => {
    if (status && !status.isPremium) {
      openVoiceAssistantLocked();
      nav({ to: "/inicio" });
    }
    if (status?.limitReached) setLimitOpen(true);
  }, [status?.isPremium, status?.limitReached]); // eslint-disable-line

  const stopTracks = () => {
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    if (recTickRef.current) { clearInterval(recTickRef.current); recTickRef.current = null; }
  };

  const onSendText = async () => {
    const text = input.trim();
    if (!text || sending) return;
    setSending(true);
    setMessages(m => [...m, { role: "user", content: text }]);
    setInput("");
    try {
      const res: any = await send({ data: { message: text, mode: "text" } });
      if (res?.error === "premium_required") { openVoiceAssistantLocked(); return; }
      if (res?.error === "limit_reached") { setLimitOpen(true); return; }
      if (res?.error === "not_configured") { toast.error("Assistente ainda não configurado."); return; }
      if (res?.error) { toast.error("Não consegui responder agora."); return; }
      setMessages(m => [...m, { role: "assistant", content: res.reply, recommendedCategory: res.recommendedCategory ?? null }]);
      if (res.limitReached) setLimitOpen(true);
      await refetch();
    } catch (e) {
      console.error(e);
      toast.error("Erro ao enviar.");
    } finally {
      setSending(false);
    }
  };

  const startRecording = async () => {
    if (sending || recording) return;
    if (status?.limitReached) { setLimitOpen(true); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mime =
        MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm"
        : MediaRecorder.isTypeSupported("audio/mp4") ? "audio/mp4"
        : "";
      const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      recRef.current = rec;
      chunksRef.current = [];
      rec.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      rec.onstop = () => { void handleRecStop(); };
      startedAtRef.current = Date.now();
      setRecSecs(0);
      recTickRef.current = setInterval(() => {
        const s = Math.floor((Date.now() - startedAtRef.current) / 1000);
        setRecSecs(s);
        // Auto-stop at 60s to protect daily budget
        if (s >= 60) stopRecording();
      }, 250);
      rec.start();
      setRecording(true);
    } catch (e) {
      console.error(e);
      toast.error("Não foi possível acessar o microfone. Verifique a permissão.");
      stopTracks();
    }
  };

  const stopRecording = () => {
    const rec = recRef.current;
    if (!rec) return;
    if (rec.state !== "inactive") rec.stop();
    setRecording(false);
  };

  const handleRecStop = async () => {
    const rec = recRef.current;
    const mimeType = rec?.mimeType || "audio/webm";
    const blob = new Blob(chunksRef.current, { type: mimeType });
    chunksRef.current = [];
    stopTracks();
    const seconds = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
    if (blob.size < 1500) { toast.error("Gravação muito curta — tente de novo."); return; }
    setSending(true);
    try {
      const b64 = await blobToBase64(blob);
      const res: any = await sendVoice({
        data: {
          audioBase64: b64,
          audioMime: mimeType.split(";")[0],
          voice,
          clientSeconds: Math.min(120, seconds + 2),
        },
      });
      if (res?.error === "premium_required") { openVoiceAssistantLocked(); return; }
      if (res?.error === "limit_reached") { setLimitOpen(true); return; }
      if (res?.error === "not_configured") { toast.error("Assistente ainda não configurado."); return; }
      if (res?.error === "empty_transcript") { toast.error("Não entendi o áudio. Fale mais próximo do microfone."); return; }
      if (res?.error === "stt_error") { toast.error("Não consegui transcrever seu áudio."); return; }
      if (res?.error === "empty_reply") { toast.error("A resposta veio vazia. Tenta de novo?"); return; }
      if (res?.error) { toast.error("Não consegui responder agora."); return; }
      if (res.transcript) setMessages(m => [...m, { role: "user", content: res.transcript }]);
      if (res.reply) setMessages(m => [...m, { role: "assistant", content: res.reply, recommendedCategory: res.recommendedCategory ?? null }]);
      if (res.audioBase64) {
        const audio = new Audio(`data:${res.audioMime};base64,${res.audioBase64}`);
        audioRef.current?.pause();
        audioRef.current = audio;
        audio.play().catch(() => {});
      }
      if (res.limitReached) setLimitOpen(true);
      await refetch();
    } catch (e) {
      console.error(e);
      toast.error("Erro ao processar áudio.");
    } finally {
      setSending(false);
    }
  };

  useEffect(() => () => { stopTracks(); audioRef.current?.pause(); }, []);

  return (
    <div className="max-w-2xl mx-auto px-4 py-4 flex flex-col h-[calc(100vh-3.5rem)]">
      <div className="flex items-center justify-between mb-3">
        <Button variant="ghost" size="icon" onClick={() => nav({ to: "/inicio" })} aria-label="Voltar">
          <ArrowLeft />
        </Button>
        <h1 className="text-lg font-semibold flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-primary" /> Assistente
        </h1>
        <div className="w-14 text-right text-xs text-muted-foreground">
          {status ? formatMinLeft(status.secondsRemaining) : "--:--"}
        </div>
      </div>

      <div className="flex items-center gap-2 mb-3">
        <div className="inline-flex rounded-xl border border-calm bg-card p-1 text-sm">
          <button
            onClick={() => setMode("text")}
            className={cn("px-3 py-1.5 rounded-lg flex items-center gap-1.5", mode === "text" && "bg-primary text-primary-foreground")}
          >
            <MessageSquareText className="h-4 w-4" /> Texto
          </button>
          <button
            onClick={() => setMode("voice")}
            className={cn("px-3 py-1.5 rounded-lg flex items-center gap-1.5", mode === "voice" && "bg-primary text-primary-foreground")}
          >
            <AudioLines className="h-4 w-4" /> Voz
          </button>
        </div>
        {mode === "voice" && (
          <div className="inline-flex rounded-xl border border-calm bg-card p-1 text-sm">
            <button
              onClick={() => setVoice("feminina")}
              className={cn("px-3 py-1.5 rounded-lg", voice === "feminina" && "bg-primary text-primary-foreground")}
            >
              Feminina
            </button>
            <button
              onClick={() => setVoice("masculina")}
              className={cn("px-3 py-1.5 rounded-lg", voice === "masculina" && "bg-primary text-primary-foreground")}
            >
              Masculina
            </button>
          </div>
        )}
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto rounded-xl border border-calm bg-card p-4 space-y-3">
        {messages.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-8">
            {mode === "voice"
              ? "Toque no microfone e fale como você está se sentindo."
              : "Como você está se sentindo agora? Conte para mim."}
          </p>
        )}
        {messages.map((m, i) => (
          <div key={i} className={m.role === "user" ? "text-right" : "text-left"}>
            <div className={`inline-block max-w-[85%] rounded-2xl px-4 py-2 whitespace-pre-wrap text-left ${
              m.role === "user" ? "bg-primary text-primary-foreground" : "bg-accent text-foreground"
            }`}>
              {m.content}
            </div>
            {m.role === "assistant" && m.recommendedCategory && (
              <div className="mt-2">
                <button
                  onClick={() => startActivity(m.recommendedCategory!)}
                  className="inline-flex items-center gap-2 rounded-full bg-primary text-primary-foreground px-4 py-2 text-sm font-medium shadow-sm hover:opacity-90 active:scale-[0.98] transition"
                >
                  <Play className="h-4 w-4" />
                  {ACTIVITY_LABELS[m.recommendedCategory] ?? "Fazer atividade"}
                </button>
              </div>
            )}
          </div>
        ))}
        {sending && <p className="text-xs text-muted-foreground">Pensando…</p>}
      </div>

      {mode === "text" ? (
        <div className="mt-3 flex gap-2">
          <Input
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); onSendText(); } }}
            placeholder="Escreva o que está sentindo…"
            disabled={sending || (status?.limitReached ?? false)}
          />
          <Button onClick={onSendText} disabled={sending || !input.trim() || (status?.limitReached ?? false)}>
            <Send className="h-4 w-4" />
          </Button>
        </div>
      ) : (
        <div className="mt-3 flex flex-col items-center gap-2">
          <button
            onClick={recording ? stopRecording : startRecording}
            disabled={sending || (status?.limitReached ?? false)}
            className={cn(
              "h-20 w-20 rounded-full flex items-center justify-center shadow-lg transition-all",
              recording ? "bg-destructive text-destructive-foreground animate-pulse" : "bg-primary text-primary-foreground hover:scale-105",
              (sending || status?.limitReached) && "opacity-50 cursor-not-allowed",
            )}
            aria-label={recording ? "Parar gravação" : "Falar"}
          >
            {recording ? <Square className="h-8 w-8" /> : <Mic className="h-8 w-8" />}
          </button>
          <p className="text-xs text-muted-foreground">
            {recording ? `Gravando… ${recSecs}s (toque para parar)` : sending ? "Processando…" : "Toque no microfone para falar"}
          </p>
        </div>
      )}

      <AssistantLimitDialog
        open={limitOpen}
        onOpenChange={setLimitOpen}
        onSeeActivities={() => {
          setLimitOpen(false);
          nav({ to: "/inicio" });
          setTimeout(() => openSpecificActivities(), 100);
        }}
        onBack={() => { setLimitOpen(false); nav({ to: "/inicio" }); }}
      />
    </div>
  );
}
