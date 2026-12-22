import { createFileRoute, Outlet, Link } from "@tanstack/react-router";
import { parseAnalyticsSearch } from "@/components/admin/AnalyticsFilters";

const SUB_NAV = [
  { to: "/admin/analytics", label: "Visão geral", exact: true },
  { to: "/admin/analytics/atividades", label: "Uso das atividades" },
  { to: "/admin/analytics/horarios", label: "Horários de uso" },
  { to: "/admin/analytics/planos", label: "Planos" },
  { to: "/admin/analytics/assistente", label: "Assistente de voz" },
  { to: "/admin/analytics/inativos", label: "Usuários inativos" },
  { to: "/admin/analytics/eventos", label: "Eventos" },
];

export const Route = createFileRoute("/_authenticated/_admin/admin/analytics")({
  validateSearch: (raw: Record<string, unknown>) => parseAnalyticsSearch(raw),
  head: () => ({ meta: [{ title: "Analytics — Painel Botão do Agora" }] }),
  component: AnalyticsLayout,
});

function AnalyticsLayout() {
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold">Analytics</h1>
      <nav className="flex flex-wrap gap-2">
        {SUB_NAV.map((n) => (
          <Link
            key={n.to}
            to={n.to as never}
            activeOptions={{ exact: !!n.exact }}
            className="rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground hover:bg-accent/50 transition-colors"
            activeProps={{ className: "bg-primary text-primary-foreground border-primary" }}
          >
            {n.label}
          </Link>
        ))}
      </nav>
      <Outlet />
    </div>
  );
}
