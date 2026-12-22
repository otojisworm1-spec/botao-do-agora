import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export const Route = createFileRoute("/_authenticated/atividade")({
  component: AtividadePage,
});

type Stored = { activity: { id: string; title: string; body: string }; eventId: string | null; categoryCode: string; excludeIds: string[] };

function AtividadePage() {
  const nav = useNavigate();
  const [data, setData] = useState<Stored | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(40);

  useEffect(() => {
    const raw = sessionStorage.getItem("current_activity");
    if (!raw) { nav({ to: "/inicio" }); return; }
    setData(JSON.parse(raw));
  }, [nav]);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const t = setTimeout(() => setSecondsLeft(s => s - 1), 1000);
    return () => clearTimeout(t);
  }, [secondsLeft]);

  if (!data) return null;
  const canFinish = secondsLeft <= 0;

  return (
    <div className="min-h-[calc(100vh-3.5rem)] flex flex-col items-center px-6 py-10 gap-8">
      <Card className="p-8 max-w-xl w-full bg-calm/40 border-calm">
        <h1 className="text-2xl font-semibold text-foreground mb-4">{data.activity.title}</h1>
        <p className="text-foreground/90 leading-relaxed whitespace-pre-line">{data.activity.body}</p>
        <p className="mt-6 text-xs text-muted-foreground">🔊 Áudio guiado chega na próxima fase.</p>
      </Card>
      <Button
        size="lg"
        disabled={!canFinish}
        onClick={() => nav({ to: "/atividade/feedback" })}
        className="rounded-full px-8"
      >
        {canFinish ? "Atividade concluída" : `Concluir em ${secondsLeft}s`}
      </Button>
    </div>
  );
}
