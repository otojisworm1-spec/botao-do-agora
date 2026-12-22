import { createFileRoute, Outlet, redirect, Link } from "@tanstack/react-router";
import { requireAdminRole } from "@/lib/admin-gate";

const NAV = [
  { to: "/admin", label: "Dashboard" },
  { to: "/admin/atividades", label: "Atividades" },
  { to: "/admin/analytics", label: "Analytics" },
  { to: "/admin/nova-atividade", label: "Nova atividade" },
  { to: "/admin/fluxos", label: "Fluxos" },
  { to: "/admin/intervalos", label: "Intervalos" },
  { to: "/admin/pdfs", label: "PDFs" },
  { to: "/admin/desafios", label: "Desafios" },

  { to: "/admin/menu", label: "Gerenciamento do Menu" },
  { to: "/admin/idiomas", label: "Idiomas" },
  { to: "/admin/vozes", label: "Vozes" },
  { to: "/admin/configuracoes", label: "Configurações" },
  { to: "/admin/storage", label: "Storage" },
  { to: "/admin/historico", label: "Histórico" },
];

export const Route = createFileRoute("/_authenticated/_admin")({
  beforeLoad: async () => {
    // Não admin: "página não encontrada". Admin sem 2FA na sessão: tela do código.
    const aal = await requireAdminRole();
    if (aal.currentLevel !== "aal2") {
      throw redirect({ to: aal.nextLevel === "aal2" ? "/admin/2fa" : "/admin/2fa/ativar" });
    }
  },
  component: AdminLayout,
});

function AdminLayout() {
  return (
    <div className="max-w-6xl mx-auto px-4 py-6">
      <nav className="flex flex-wrap gap-2 mb-6">
        {NAV.map((n) => (
          <Link
            key={n.to}
            to={n.to as never}
            activeOptions={{ exact: n.to === "/admin" }}
            className="rounded-full border border-border px-3 py-1.5 text-sm text-muted-foreground hover:bg-accent/50 transition-colors"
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
