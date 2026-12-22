import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/_authenticated/_admin/admin/usuarios")({
  component: () => (
    <div className="max-w-3xl mx-auto px-6 py-10">
      <h1 className="text-2xl font-semibold mb-4">Usuários</h1>
      <p className="text-muted-foreground">Listagem chegará com a fase de pagamentos.</p>
    </div>
  ),
});
