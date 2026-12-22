import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { Card } from "@/components/ui/card";
import {
  AnalyticsFilters,
  toFilterPayload,
  useAnalyticsSearch,
} from "@/components/admin/AnalyticsFilters";
import { Stat, formatSeconds } from "@/components/admin/analytics-ui";
import { analyticsOverview } from "@/lib/admin-analytics.functions";

export const Route = createFileRoute("/_authenticated/_admin/admin/analytics/")({
  head: () => ({ meta: [{ title: "Visão geral — Analytics Botão do Agora" }] }),
  component: OverviewPage,
});

function OverviewPage() {
  const search = useAnalyticsSearch();
  const fn = useServerFn(analyticsOverview);
  const { data, isLoading } = useQuery({
    queryKey: ["analytics-overview", search],
    queryFn: () => fn({ data: toFilterPayload(search) }),
  });

  const o: any = data?.overview ?? {};
  const daily = (o.daily ?? []) as { day: string; events: number; users: number }[];

  return (
    <div className="space-y-4">
      <AnalyticsFilters />

      {isLoading ? (
        <p className="text-muted-foreground">Carregando…</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Total de usuários" value={o.total_users ?? 0} />
            <Stat label="Novos cadastros" value={o.new_signups ?? 0} hint="no período" />
            <Stat label="Ativos hoje" value={o.active_today ?? 0} />
            <Stat label="Ativos na semana" value={o.active_week ?? 0} />
            <Stat label="Ativos no mês" value={o.active_month ?? 0} />
            <Stat label="Usuários Free" value={o.plan_free ?? 0} />
            <Stat label="Usuários Plus" value={o.plan_plus ?? 0} />
            <Stat label="Usuários Premium" value={o.plan_premium ?? 0} />
            <Stat label="Sessões hoje" value={o.sessions_today ?? 0} />
            <Stat label="Sessões no período" value={o.sessions_period ?? 0} />
            <Stat
              label="Tempo médio de sessão"
              value={formatSeconds(o.avg_session_seconds)}
            />
            <Stat label="Atividades concluídas" value={o.activities_completed ?? 0} />
          </div>

          <Card className="p-5">
            <h2 className="font-medium mb-3">Eventos e usuários por dia</h2>
            {daily.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhum evento registrado no período selecionado.
              </p>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={daily}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="day" fontSize={11} tickLine={false} />
                    <YAxis fontSize={11} tickLine={false} allowDecimals={false} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="events"
                      name="Eventos"
                      stroke="hsl(var(--primary))"
                      fill="hsl(var(--primary) / 0.2)"
                    />
                    <Area
                      type="monotone"
                      dataKey="users"
                      name="Usuários"
                      stroke="hsl(var(--accent-foreground))"
                      fill="hsl(var(--accent) / 0.4)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
