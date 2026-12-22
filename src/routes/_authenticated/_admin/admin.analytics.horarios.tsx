import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Card } from "@/components/ui/card";
import {
  AnalyticsFilters,
  toFilterPayload,
  useAnalyticsSearch,
} from "@/components/admin/AnalyticsFilters";
import { analyticsHeatmap } from "@/lib/admin-analytics.functions";

export const Route = createFileRoute("/_authenticated/_admin/admin/analytics/horarios")({
  head: () => ({ meta: [{ title: "Horários de uso — Analytics" }] }),
  component: HeatmapPage,
});

const DAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function HeatmapPage() {
  const search = useAnalyticsSearch();
  const fn = useServerFn(analyticsHeatmap);
  const { data, isLoading } = useQuery({
    queryKey: ["analytics-heatmap", search],
    queryFn: () => fn({ data: toFilterPayload(search) }),
  });

  const cells = (data?.heatmap ?? []) as { dow: number; hour: number; count: number }[];
  const map = new Map<string, number>();
  let max = 0;
  for (const c of cells) {
    map.set(`${c.dow}-${c.hour}`, Number(c.count));
    max = Math.max(max, Number(c.count));
  }

  return (
    <div className="space-y-4">
      <AnalyticsFilters />

      <Card className="p-5 overflow-x-auto">
        <h2 className="font-medium mb-1">Quando os usuários usam o app</h2>
        <p className="text-xs text-muted-foreground mb-4">
          Eventos por dia da semana e hora (UTC). Quanto mais escuro, maior o uso.
        </p>

        {isLoading ? (
          <p className="text-muted-foreground">Carregando…</p>
        ) : max === 0 ? (
          <p className="text-sm text-muted-foreground">Sem dados no período.</p>
        ) : (
          <div className="min-w-[720px]">
            <div className="flex gap-1 pl-10 mb-1">
              {Array.from({ length: 24 }, (_, h) => (
                <div key={h} className="w-6 text-center text-[10px] text-muted-foreground">
                  {h}
                </div>
              ))}
            </div>
            {DAYS.map((label, dow) => (
              <div key={dow} className="flex items-center gap-1 mb-1">
                <div className="w-9 text-[11px] text-muted-foreground">{label}</div>
                {Array.from({ length: 24 }, (_, h) => {
                  const value = map.get(`${dow}-${h}`) ?? 0;
                  const intensity = value === 0 ? 0 : 0.15 + (value / max) * 0.85;
                  return (
                    <div
                      key={h}
                      title={`${label} ${h}h — ${value} eventos`}
                      className="w-6 h-6 rounded-sm border border-border/50"
                      style={{ backgroundColor: `hsl(var(--primary) / ${intensity})` }}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
