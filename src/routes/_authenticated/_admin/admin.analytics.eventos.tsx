import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { analyticsRecentEvents } from "@/lib/admin-analytics.functions";

export const Route = createFileRoute("/_authenticated/_admin/admin/analytics/eventos")({
  head: () => ({ meta: [{ title: "Eventos — Analytics" }] }),
  component: EventsPage,
});

function EventsPage() {
  const fn = useServerFn(analyticsRecentEvents);
  const { data, isLoading } = useQuery({
    queryKey: ["analytics-events"],
    queryFn: () => fn({ data: { limit: 100 } }),
    refetchInterval: 30_000,
  });

  const events = (data?.events ?? []) as any[];

  return (
    <Card className="p-0 overflow-hidden">
      <div className="p-5 pb-3">
        <h2 className="font-medium">Últimos eventos registrados</h2>
        <p className="text-xs text-muted-foreground">
          Fluxo bruto vindo do banco de dados, útil para conferir o rastreamento.
        </p>
      </div>
      <div className="max-h-[600px] overflow-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 sticky top-0">
            <tr>
              <th className="text-left p-3 font-medium">Quando</th>
              <th className="text-left p-3 font-medium">Evento</th>
              <th className="text-left p-3 font-medium">Categoria</th>
              <th className="text-left p-3 font-medium">Plataforma</th>
              <th className="text-left p-3 font-medium">Metadados</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td className="p-4 text-muted-foreground" colSpan={5}>
                  Carregando…
                </td>
              </tr>
            )}
            {events.map((e) => (
              <tr key={e.id} className="border-t border-border align-top">
                <td className="p-3 whitespace-nowrap text-muted-foreground">
                  {new Date(e.occurred_at).toLocaleString("pt-BR")}
                </td>
                <td className="p-3 font-medium">{e.event_name}</td>
                <td className="p-3">
                  <Badge variant="secondary">{e.event_category}</Badge>
                </td>
                <td className="p-3 text-muted-foreground">{e.platform}</td>
                <td className="p-3 font-mono text-[11px] break-all text-muted-foreground">
                  {JSON.stringify(e.metadata)}
                </td>
              </tr>
            ))}
            {!isLoading && events.length === 0 && (
              <tr>
                <td className="p-4 text-muted-foreground" colSpan={5}>
                  Nenhum evento registrado ainda.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
