import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { adminDashboard } from "@/lib/admin-activities.functions";

export const Route = createFileRoute("/_authenticated/_admin/admin/")({
  head: () => ({ meta: [{ title: "Painel administrativo — Botão do Agora" }] }),
  component: Dashboard,
});

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <Card className="p-5">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="text-3xl font-semibold mt-1">{value}</p>
    </Card>
  );
}

function Tally({ title, rows }: { title: string; rows: { label: string; count: number }[] }) {
  return (
    <Card className="p-5">
      <h2 className="font-medium mb-3">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma atividade ainda.</p>
      ) : (
        <ul className="space-y-1.5 text-sm">
          {rows.map((r) => (
            <li key={r.label} className="flex justify-between">
              <span className="text-muted-foreground">{r.label}</span>
              <span className="font-medium">{r.count}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Dashboard() {
  const fn = useServerFn(adminDashboard);
  const { data, isLoading } = useQuery({ queryKey: ["admin-dashboard"], queryFn: () => fn() });

  if (isLoading || !data) return <p className="text-muted-foreground">Carregando…</p>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Dashboard</h1>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Total de atividades" value={data.total} />
        <Stat label="Publicadas" value={data.ready} />
        <Stat label="Idiomas" value={data.byLanguage.length} />
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <Tally title="Por categoria" rows={data.byCategory} />
        <Tally title="Por idioma" rows={data.byLanguage} />
        <Tally
          title="Por voz"
          rows={data.byVoice.map((v) => ({
            label: v.label === "male" ? "Masculina" : "Feminina",
            count: v.count,
          }))}
        />
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <Card className="p-5">
          <h2 className="font-medium mb-3">Últimas criadas</h2>
          <RecentList items={data.lastCreated} />
        </Card>
        <Card className="p-5">
          <h2 className="font-medium mb-3">Últimas editadas</h2>
          <RecentList items={data.lastEdited} />
        </Card>
      </div>

      <Card className="p-5 space-y-2">
        <h2 className="font-medium">Integrações</h2>
        <div className="flex flex-wrap gap-2 text-sm">
          <Badge variant={data.integrations.elevenlabs ? "default" : "destructive"}>
            ElevenLabs {data.integrations.elevenlabs ? "conectada" : "desconectada"}
          </Badge>
          <Badge variant={data.integrations.ai ? "default" : "destructive"}>
            IA de tradução {data.integrations.ai ? "disponível" : "indisponível"}
          </Badge>
          <Badge variant="secondary">Bucket: {data.integrations.bucket}</Badge>
          {data.integrations.missingVoices.length > 0 && (
            <Badge variant="destructive">
              Voice IDs faltando: {data.integrations.missingVoices.join(", ")}
            </Badge>
          )}
        </div>
      </Card>
    </div>
  );
}

function RecentList({
  items,
}: {
  items: { id: string; title: string; at: string; status: string }[];
}) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">Nada por aqui.</p>;
  return (
    <ul className="space-y-2 text-sm">
      {items.map((i) => (
        <li key={i.id + i.at} className="flex items-center justify-between gap-3">
          <Link
            to="/admin/atividade/$id"
            params={{ id: i.id }}
            className="truncate hover:underline"
          >
            {i.title}
          </Link>
          <span className="shrink-0 text-xs text-muted-foreground">
            {new Date(i.at).toLocaleDateString("pt-BR")}
          </span>
        </li>
      ))}
    </ul>
  );
}
