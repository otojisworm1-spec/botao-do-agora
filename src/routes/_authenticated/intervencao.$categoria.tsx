import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { pickActivity } from "@/lib/activities.functions";
import { toast } from "sonner";
import { useState } from "react";

export const Route = createFileRoute("/_authenticated/intervencao/$categoria")({
  component: CategoriaPage,
});

function CategoriaPage() {
  const { categoria } = Route.useParams();
  const nav = useNavigate();
  const pick = useServerFn(pickActivity);
  const [loading, setLoading] = useState(false);

  const start = async () => {
    setLoading(true);
    try {
      const res = await pick({ data: { categoryCode: categoria } });
      if (!res.activity) { toast.error("Nenhuma atividade disponível"); return; }
      sessionStorage.setItem("current_activity", JSON.stringify({ ...res, categoryCode: categoria, excludeIds: [res.activity.id] }));
      nav({ to: "/atividade" });
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-[calc(100vh-3.5rem)] flex flex-col items-center justify-center px-6 gap-8">
      <p className="text-muted-foreground text-sm">Categoria: {categoria}</p>
      <button
        onClick={start}
        disabled={loading}
        className="rounded-full h-56 w-56 md:h-72 md:w-72 bg-primary text-primary-foreground shadow-2xl shadow-primary/30 hover:scale-[1.02] active:scale-95 transition-transform text-xl md:text-2xl font-semibold px-6 disabled:opacity-70"
      >
        Retornar<br />para o presente
      </button>
      <Button variant="ghost" onClick={() => nav({ to: "/intervencao" })}>Voltar</Button>
    </div>
  );
}
