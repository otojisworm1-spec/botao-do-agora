import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/_authenticated/_admin/admin/ui")({
  component: () => (
    <div className="max-w-3xl mx-auto px-6 py-10">
      <h1 className="text-2xl font-semibold mb-4">Elementos dinâmicos</h1>
      <p className="text-muted-foreground">Cadastre botões e links por slot (home/header/perfil). UI de edição na próxima iteração.</p>
    </div>
  ),
});
