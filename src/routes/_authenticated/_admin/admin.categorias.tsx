import { createFileRoute, redirect } from "@tanstack/react-router";

/** Categories moved into the unified menu manager. */
export const Route = createFileRoute("/_authenticated/_admin/admin/categorias")({
  beforeLoad: () => {
    throw redirect({ to: "/admin/menu" });
  },
  component: () => null,
});
