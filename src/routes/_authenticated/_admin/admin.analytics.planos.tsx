import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Card } from "@/components/ui/card";
import {
  AnalyticsFilters,
  toFilterPayload,
  useAnalyticsSearch,
} from "@/components/admin/AnalyticsFilters";
import { Stat } from "@/components/admin/analytics-ui";
import { analyticsPlans } from "@/lib/admin-analytics.functions";

export const Route = createFileRoute("/_authenticated/_admin/admin/analytics/planos")({
  head: () => ({ meta: [{ title: "Planos — Analytics" }] }),
  component: PlansAnalyticsPage,
});

function money(cents: number) {
  return `R$ ${(Number(cents ?? 0) / 100).toFixed(2).replace(".", ",")}`;
}

function PlansAnalyticsPage() {
  const search = useAnalyticsSearch();
  const fn = useServerFn(analyticsPlans);
  const { data, isLoading } = useQuery({
    queryKey: ["analytics-plans", search],
    queryFn: () => fn({ data: toFilterPayload(search) }),
  });

  const p: any = data?.plans ?? {};
  const started = Number(p.checkout_started ?? 0);
  const done = Number(p.checkout_completed ?? 0);

  return (
    <div className="space-y-4">
      <AnalyticsFilters />

      {isLoading ? (
        <p className="text-muted-foreground">Carregando…</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Receita mensal (MRR)" value={money(p.mrr_cents ?? 0)} />
            <Stat label="Assinaturas ativas" value={p.active_subscriptions ?? 0} />
            <Stat label="Renovações" value={p.renewals ?? 0} />
            <Stat label="Cancelamentos" value={p.cancellations ?? 0} />
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <Card className="p-5 space-y-2 text-sm">
              <h2 className="font-medium mb-2">Conversões</h2>
              <Row label="Free → Plus" value={p.free_to_plus ?? 0} />
              <Row label="Free → Premium" value={p.free_to_premium ?? 0} />
              <Row label="Plus → Premium" value={p.plus_to_premium ?? 0} />
              <Row label="Downgrades" value={p.downgrades ?? 0} />
            </Card>

            <Card className="p-5 space-y-2 text-sm">
              <h2 className="font-medium mb-2">Funil de checkout</h2>
              <Row label="Visualizou planos" value={p.plans_viewed ?? 0} />
              <Row label="Visualizou Plus" value={p.plus_viewed ?? 0} />
              <Row label="Visualizou Premium" value={p.premium_viewed ?? 0} />
              <Row label="Checkout iniciado" value={started} />
              <Row label="Checkout concluído" value={done} />
              <Row
                label="Taxa de conversão do checkout"
                value={started > 0 ? `${Math.round((done / started) * 100)}%` : "—"}
              />
              <Row label="Falhas de pagamento" value={p.payment_failures ?? 0} />
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}
