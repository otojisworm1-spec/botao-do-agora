import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { adminHistory } from "@/lib/admin-activities.functions";

export const Route = createFileRoute("/_authenticated/_admin/admin/historico")({
  head: () => ({ meta: [{ title: "Histórico — Painel Botão do Agora" }] }),
  component: History,
});

const LABELS: Record<string, string> = {
  create: "Criação",
  update: "Edição",
  delete: "Exclusão",
  duplicate: "Duplicação",
  regenerate: "Novo áudio",
  translate: "Tradução",
  timeline: "Timeline",
};

function History() {
  const fn = useServerFn(adminHistory);
  const { data, isLoading } = useQuery({ queryKey: ["admin-history"], queryFn: () => fn() });

  if (isLoading || !data) return <p className="text-muted-foreground">Carregando…</p>;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold">Histórico de geração</h1>

      {data.entries.length === 0 ? (
        <Card className="p-6 text-muted-foreground">Nenhuma operação registrada.</Card>
      ) : (
        <div className="space-y-2">
          {data.entries.map((e: any) => (
            <Card key={e.id} className="p-4 flex flex-wrap items-center gap-3">
              <Badge variant="secondary">{LABELS[e.operation] ?? e.operation}</Badge>
              <span className="flex-1 min-w-40 truncate">{e.activity_title ?? "—"}</span>
              <span className="text-xs text-muted-foreground">{e.admin_name}</span>
              <span className="text-xs text-muted-foreground">
                {new Date(e.created_at).toLocaleString("pt-BR")}
              </span>
              {e.details?.timeline_source && (
                <Badge variant="outline">timeline: {e.details.timeline_source}</Badge>
              )}
              {e.details?.language && <Badge variant="outline">{e.details.language}</Badge>}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
