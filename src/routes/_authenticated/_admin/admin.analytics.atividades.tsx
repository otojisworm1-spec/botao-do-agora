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
import { analyticsActivityUsage } from "@/lib/admin-analytics.functions";

export const Route = createFileRoute("/_authenticated/_admin/admin/analytics/atividades")({
  head: () => ({ meta: [{ title: "Uso das atividades — Analytics" }] }),
  component: UsagePage,
});

function UsagePage() {
  const search = useAnalyticsSearch();
  const fn = useServerFn(analyticsActivityUsage);
  const { data, isLoading } = useQuery({
    queryKey: ["analytics-usage", search],
    queryFn: () => fn({ data: toFilterPayload(search) }),
  });

  const u: any = data?.usage ?? {};
  const activities = (u.activities ?? []) as any[];
  const started = Number(u.started ?? 0);
  const completed = Number(u.completed ?? 0);
  const rate = started > 0 ? Math.round((completed / started) * 100) : 0;

  return (
    <div className="space-y-4">
      <AnalyticsFilters />

      {isLoading ? (
        <p className="text-muted-foreground">Carregando…</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Iniciadas" value={started} />
            <Stat label="Concluídas" value={completed} />
            <Stat label="Interrompidas" value={u.abandoned ?? 0} />
            <Stat label="Taxa de conclusão" value={`${rate}%`} />
            <Stat label="Tempo médio" value={formatSeconds(u.avg_seconds)} />
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <RankList title="Categorias mais utilizadas" rows={u.categories ?? []} />
            <RankList title="Subcategorias mais utilizadas" rows={u.subcategories ?? []} />
            <RankList
              title="Vozes utilizadas"
              rows={(u.voice_usage ?? []).map((v: any) => ({
                name: v.name === "male" ? "Masculina" : v.name === "female" ? "Feminina" : v.name,
                count: v.count,
              }))}
            />
            <RankList title="Idiomas utilizados" rows={u.language_usage ?? []} />
          </div>

          <Card className="p-0 overflow-hidden">
            <div className="p-5 pb-3">
              <h2 className="font-medium">Atividades mais utilizadas</h2>
            </div>
            <div className="max-h-[520px] overflow-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 sticky top-0">
                  <tr>
                    <th className="text-left p-3 font-medium">Atividade</th>
                    <th className="text-right p-3 font-medium">Iniciadas</th>
                    <th className="text-right p-3 font-medium">Concluídas</th>
                    <th className="text-right p-3 font-medium">Conclusão</th>
                    <th className="text-right p-3 font-medium">Tempo médio</th>
                  </tr>
                </thead>
                <tbody>
                  {activities.map((a, i) => {
                    const s = Number(a.started ?? 0);
                    const c = Number(a.completed ?? 0);
                    return (
                      <tr key={`${a.name}-${i}`} className="border-t border-border">
                        <td className="p-3">{a.name}</td>
                        <td className="p-3 text-right">{s}</td>
                        <td className="p-3 text-right">{c}</td>
                        <td className="p-3 text-right">
                          {s > 0 ? `${Math.round((c / s) * 100)}%` : "—"}
                        </td>
                        <td className="p-3 text-right text-muted-foreground">
                          {formatSeconds(a.avg_seconds)}
                        </td>
                      </tr>
                    );
                  })}
                  {activities.length === 0 && (
                    <tr>
                      <td className="p-4 text-muted-foreground" colSpan={5}>
                        Sem dados no período.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
