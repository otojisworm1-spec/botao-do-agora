import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Stat } from "@/components/admin/analytics-ui";
import { analyticsInactiveUsers } from "@/lib/admin-analytics.functions";

export const Route = createFileRoute("/_authenticated/_admin/admin/analytics/inativos")({
  head: () => ({ meta: [{ title: "Usuários inativos — Analytics" }] }),
  component: InactivePage,
});

type SortKey = "days" | "last_access" | "signup" | "plan";

const selectClass = "h-9 rounded-md border border-input bg-background px-2 text-sm";

function fmt(date: string | null) {
  if (!date) return "—";
  return new Date(date).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function InactivePage() {
  const fn = useServerFn(analyticsInactiveUsers);
  const [minDays, setMinDays] = useState(7);
  const [plan, setPlan] = useState("");
  const [sort, setSort] = useState<SortKey>("days");

  const { data, isLoading } = useQuery({
    queryKey: ["analytics-inactive", minDays, plan],
    queryFn: () => fn({ data: { minDays, plan: plan || null, limit: 500 } }),
  });

  const result: any = data?.result ?? {};
  const users = useMemo(() => {
    const list = [...((result.users ?? []) as any[])];
    list.sort((a, b) => {
      if (sort === "days") return Number(b.days_inactive) - Number(a.days_inactive);
      if (sort === "last_access")
        return new Date(b.last_activity_at).getTime() - new Date(a.last_activity_at).getTime();
      if (sort === "signup")
        return new Date(b.signed_up_at ?? 0).getTime() - new Date(a.signed_up_at ?? 0).getTime();
      return String(a.plan).localeCompare(String(b.plan));
    });
    return list;
  }, [result.users, sort]);

  return (
    <div className="space-y-4">
      <Card className="p-3 flex flex-wrap items-center gap-2">
        <select
          className={selectClass}
          value={minDays}
          onChange={(e) => setMinDays(Number(e.target.value))}
        >
          <option value={7}>7+ dias sem uso</option>
          <option value={14}>14+ dias sem uso</option>
          <option value={30}>30+ dias sem uso</option>
          <option value={60}>60+ dias sem uso</option>
          <option value={90}>90+ dias sem uso</option>
        </select>
        <select className={selectClass} value={plan} onChange={(e) => setPlan(e.target.value)}>
          <option value="">Todos os planos</option>
          <option value="free">Free</option>
          <option value="plus">Plus</option>
          <option value="premium">Premium</option>
        </select>
        <select
          className={selectClass}
          value={sort}
          onChange={(e) => setSort(e.target.value as SortKey)}
        >
          <option value="days">Maior tempo de inatividade</option>
          <option value="last_access">Último acesso</option>
          <option value="signup">Data de cadastro</option>
          <option value="plan">Plano</option>
        </select>
      </Card>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Usuários inativos" value={result.total ?? 0} hint={`${minDays}+ dias sem uso`} />
        <Stat label="Listados" value={users.length} />
      </div>

      <Card className="p-0 overflow-hidden">
        <div className="max-h-[560px] overflow-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 sticky top-0">
              <tr>
                <th className="text-left p-3 font-medium">Usuário</th>
                <th className="text-left p-3 font-medium">Plano</th>
                <th className="text-left p-3 font-medium">Última atividade</th>
                <th className="text-right p-3 font-medium">Dias inativo</th>
                <th className="text-left p-3 font-medium">Cadastro</th>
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
              {!isLoading &&
                users.map((u) => (
                  <tr key={u.user_id} className="border-t border-border">
                    <td className="p-3">
                      <div className="font-medium">{u.name ?? "—"}</div>
                      <div className="text-xs text-muted-foreground">{u.email}</div>
                    </td>
                    <td className="p-3">
                      <Badge variant="secondary">{u.plan}</Badge>
                    </td>
                    <td className="p-3 text-muted-foreground">{fmt(u.last_activity_at)}</td>
                    <td className="p-3 text-right font-medium">{u.days_inactive}</td>
                    <td className="p-3 text-muted-foreground">{fmt(u.signed_up_at)}</td>
                  </tr>
                ))}
              {!isLoading && users.length === 0 && (
                <tr>
                  <td className="p-4 text-muted-foreground" colSpan={5}>
                    Nenhum usuário inativo com esses filtros.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
