import { createFileRoute } from "@tanstack/react-router";
import { Card } from "@/components/ui/card";
import { PLAN_BENEFITS, PLAN_LABELS, PLAN_ORDER, formatPlanPrice } from "@/lib/plans";

export const Route = createFileRoute("/_authenticated/_admin/admin/planos")({
  head: () => ({ meta: [{ title: "Planos — Painel Botão do Agora" }] }),
  component: Planos,
});

function Planos() {
  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Planos</h1>
        <p className="text-sm text-muted-foreground">
          O acesso é controlado pelo campo <strong>Plano mínimo</strong> em cada fluxo
          (Admin → Fluxos) e em cada item do menu (Admin → Menu). Ajuste ali para habilitar ou
          desabilitar recursos para os plano Premium.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {PLAN_ORDER.map((plan) => (
          <Card key={plan} className="p-5 space-y-2">
            <h2 className="font-medium">{PLAN_LABELS[plan]}</h2>
            <div className="text-lg font-semibold">{formatPlanPrice(plan)}</div>
            <ul className="text-sm text-muted-foreground space-y-1">
              {PLAN_BENEFITS[plan].map((b) => (
                <li key={b}>• {b}</li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </div>
  );
}
