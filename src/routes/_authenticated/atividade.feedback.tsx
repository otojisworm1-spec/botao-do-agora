import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { pickActivity, recordFeedback } from "@/lib/activities.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/atividade/feedback")({
  component: FeedbackPage,
});

function FeedbackPage() {
  const nav = useNavigate();
  const feedback = useServerFn(recordFeedback);
  const pick = useServerFn(pickActivity);

  const onSuccess = async () => {
    const raw = sessionStorage.getItem("current_activity");
    if (raw) {
      const s = JSON.parse(raw);
      if (s.eventId) await feedback({ data: { eventId: s.eventId, success: true } }).catch(console.error);
    }
    sessionStorage.removeItem("current_activity");
    toast.success("Que bom! Você voltou.");
    nav({ to: "/inicio" });
  };

  const onRetry = async () => {
    const raw = sessionStorage.getItem("current_activity");
    if (!raw) { nav({ to: "/inicio" }); return; }
    const s = JSON.parse(raw);
    if (s.eventId) await feedback({ data: { eventId: s.eventId, success: false } }).catch(console.error);
    const excludeIds = [...(s.excludeIds ?? []), s.activity.id];
    const res = await pick({ data: { categoryCode: s.categoryCode, excludeIds } });
    if (!res.activity) { toast.info("Sem novas atividades por agora."); nav({ to: "/inicio" }); return; }
    sessionStorage.setItem("current_activity", JSON.stringify({ ...res, categoryCode: s.categoryCode, excludeIds }));
    nav({ to: "/atividade" });
  };

  return (
    <div className="min-h-[calc(100vh-3.5rem)] flex flex-col items-center justify-center px-6 gap-8">
      <h1 className="text-2xl font-semibold text-center">Conseguiu retornar ao presente?</h1>
      <div className="flex flex-wrap gap-4 justify-center">
        <Button variant="outline" size="lg" className="rounded-full px-8" onClick={onRetry}>
          Não, quero outra
        </Button>
        <Button size="lg" className="rounded-full px-8" onClick={onSuccess}>
          Sim!
        </Button>
      </div>
    </div>
  );
}
