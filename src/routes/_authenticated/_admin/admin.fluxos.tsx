import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { adminListFlows, adminDeleteFlow } from "@/lib/admin-flows.functions";
import { adminListCategories } from "@/lib/admin-activities.functions";

export const Route = createFileRoute("/_authenticated/_admin/admin/fluxos")({
  head: () => ({ meta: [{ title: "Fluxos de atividade — Painel Botão do Agora" }] }),
  component: Flows,
});

function Flows() {
  const list = useServerFn(adminListFlows);
  const remove = useServerFn(adminDeleteFlow);
  const cats = useServerFn(adminListCategories);
  const qc = useQueryClient();
  const navigate = useNavigate();

  const { data } = useQuery({ queryKey: ["admin-flows"], queryFn: () => list() });
  const { data: catData } = useQuery({ queryKey: ["admin-cats"], queryFn: () => cats() });

  const catLabel = (code: string) =>
    (catData?.categories ?? []).find((c: any) => c.code === code)?.label ?? code;

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Fluxos de atividade</h1>
        <Button className="rounded-full" onClick={() => navigate({ to: "/admin/fluxo/$id", params: { id: "novo" } })}>
          Novo fluxo
        </Button>
      </div>

      <p className="text-sm text-muted-foreground">
        Cada fluxo é uma sequência de etapas. Ao iniciar, o app toca uma atividade de cada etapa,
        escolhida por sorteio sem repetição para aquele usuário.
      </p>

      <div className="space-y-2">
        {(data?.flows ?? []).map((f: any) => (
          <Card key={f.id} className="p-4 flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-48">
              <p className="font-medium">{f.name}</p>
              <p className="text-xs text-muted-foreground">
                {catLabel(f.category_code)} · {f.step_count} etapa(s) · <code>{f.slug}</code>
              </p>
            </div>
            <Badge variant={f.is_active ? "default" : "outline"}>
              {f.is_active ? "Ativo" : "Inativo"}
            </Badge>
            {f.is_premium && <Badge variant="secondary">Premium</Badge>}
            <Button asChild size="sm" variant="secondary">
              <Link to="/admin/fluxo/$id" params={{ id: f.id }}>
                Editar
              </Link>
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={async () => {
                if (!confirm(`Excluir o fluxo "${f.name}"?`)) return;
                await remove({ data: { id: f.id } });
                toast.success("Fluxo excluído.");
                qc.invalidateQueries({ queryKey: ["admin-flows"] });
              }}
            >
              Excluir
            </Button>
          </Card>
        ))}
        {(data?.flows ?? []).length === 0 && (
          <p className="text-sm text-muted-foreground">Nenhum fluxo criado ainda.</p>
        )}
      </div>
    </div>
  );
}
