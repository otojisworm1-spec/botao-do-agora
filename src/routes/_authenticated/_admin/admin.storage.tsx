import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { adminStorageOverview } from "@/lib/admin-activities.functions";

export const Route = createFileRoute("/_authenticated/_admin/admin/storage")({
  head: () => ({ meta: [{ title: "Storage — Painel Botão do Agora" }] }),
  component: Storage,
});

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

function Storage() {
  const fn = useServerFn(adminStorageOverview);
  const { data, isLoading } = useQuery({ queryKey: ["admin-storage"], queryFn: () => fn() });

  if (isLoading || !data) return <p className="text-muted-foreground">Carregando…</p>;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold">Storage</h1>

      <div className="flex flex-wrap gap-2">
        <Badge variant="secondary">Bucket: {data.bucket}</Badge>
        <Badge variant={data.bucketExists ? "default" : "destructive"}>
          {data.bucketExists ? "Bucket disponível" : "Bucket não encontrado"}
        </Badge>
        <Badge variant="outline">{data.files.length} arquivos</Badge>
        <Badge variant="outline">{formatBytes(data.totalBytes)}</Badge>
        {data.orphans > 0 && <Badge variant="destructive">{data.orphans} órfãos</Badge>}
      </div>

      <Card className="p-0 overflow-hidden">
        <div className="max-h-[520px] overflow-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 sticky top-0">
              <tr>
                <th className="text-left p-3 font-medium">Caminho</th>
                <th className="text-left p-3 font-medium">Atividade</th>
                <th className="text-right p-3 font-medium">Tamanho</th>
              </tr>
            </thead>
            <tbody>
              {data.files.map((f) => (
                <tr key={f.path} className="border-t border-border">
                  <td className="p-3 font-mono text-xs break-all">{f.path}</td>
                  <td className="p-3">
                    {f.linked ? (
                      f.title
                    ) : (
                      <Badge variant="destructive">órfão</Badge>
                    )}
                  </td>
                  <td className="p-3 text-right text-muted-foreground">{formatBytes(f.size)}</td>
                </tr>
              ))}
              {data.files.length === 0 && (
                <tr>
                  <td className="p-4 text-muted-foreground" colSpan={3}>
                    Nenhum arquivo no bucket ainda.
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
