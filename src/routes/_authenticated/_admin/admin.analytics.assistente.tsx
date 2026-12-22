import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Card } from "@/components/ui/card";
import {
  AnalyticsFilters,
  toFilterPayload,
  useAnalyticsSearch,
} from "@/components/admin/AnalyticsFilters";
import { Stat, RankList, formatSeconds } from "@/components/admin/analytics-ui";
import { analyticsAssistant } from "@/lib/admin-analytics.functions";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

export const Route = createFileRoute("/_authenticated/_admin/admin/analytics/assistente")({
  head: () => ({ meta: [{ title: "Assistente de voz — Analytics" }] }),
  component: AssistantAnalyticsPage,
});

function AssistantAnalyticsPage() {
  const search = useAnalyticsSearch();
  const fn = useServerFn(analyticsAssistant);
  const { data, isLoading } = useQuery({
    queryKey: ["analytics-assistant", search],
    queryFn: () => fn({ data: toFilterPayload(search) }),
  });

  const a: any = data?.assistant ?? {};
  const daily = (a.daily ?? []) as { day: string; count: number }[];

  return (
    <div className="space-y-4">
      <AnalyticsFilters />

      {isLoading ? (
        <p className="text-muted-foreground">Carregando…</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Conversas" value={a.conversations ?? 0} />
            <Stat label="Tentativas de acesso" value={a.access_attempts ?? 0} />
            <Stat label="Tempo médio" value={formatSeconds(a.avg_seconds)} />
            <Stat label="Mensagens por conversa" value={a.avg_messages ?? 0} />
            <Stat label="Mensagens totais" value={a.total_messages ?? 0} />
            <Stat
              label="Tokens estimados"
              value={Number(a.total_tokens ?? 0).toLocaleString("pt-BR")}
            />
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <Card className="p-5">
              <h2 className="font-medium mb-3">Mensagens por dia</h2>
              {daily.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sem dados no período.</p>
              ) : (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={daily}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                      <XAxis dataKey="day" fontSize={11} tickLine={false} />
                      <YAxis fontSize={11} tickLine={false} allowDecimals={false} />
                      <Tooltip />
                      <Bar dataKey="count" name="Mensagens" fill="hsl(var(--primary))" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>
            <RankList title="Idiomas utilizados" rows={a.languages ?? []} />
          </div>
        </>
      )}
    </div>
  );
}
