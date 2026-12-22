import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ChevronDown, ChevronRight, Download, Eye, Lock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { listPdfActivities } from "@/lib/pdfs.functions";
import { useAppDialogs } from "@/components/app/DialogsProvider";

export const Route = createFileRoute("/_authenticated/pdfs")({
  head: () => ({
    meta: [
      { title: "Atividades em PDF — Botão do Agora" },
      { name: "description", content: "Atividades em PDF para ler ou baixar, organizadas por categoria." },
      { property: "og:title", content: "Atividades em PDF — Botão do Agora" },
      { property: "og:description", content: "Atividades em PDF para ler ou baixar, organizadas por categoria." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PdfsPage,
});

function PdfsPage() {
  const { openPlans } = useAppDialogs();
  const { data, isLoading } = useQuery({ queryKey: ["pdf-activities"], queryFn: () => listPdfActivities() });
  const [open, setOpen] = useState<Record<string, boolean>>({});

  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 py-8">
      <h1 className="text-2xl font-semibold">Atividades em PDF</h1>
      <p className="text-sm text-muted-foreground">Leia no app ou baixe para fazer no seu ritmo.</p>
      {isLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}
      {data?.locked && (
        <Card className="space-y-3 p-5 text-center">
          <Lock className="mx-auto h-6 w-6 text-primary" />
          <p>As atividades em PDF fazem parte do plano Premium.</p>
          <Button className="rounded-full" onClick={openPlans}>Fazer Upgrade Para Premium</Button>
        </Card>
      )}
      {data && !data.locked && (
        <Card className="divide-y divide-border p-0">
          {data.groups.map((g) => {
            const isOpen = !!open[g.code];
            return (
              <div key={g.code}>
                <button
                  className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-accent"
                  onClick={() => setOpen((o) => ({ ...o, [g.code]: !o[g.code] }))}
                >
                  <span className="flex-1 font-medium">{g.label}</span>
                  <span className="text-xs text-muted-foreground">{g.items.length}</span>
                  {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                </button>
                {isOpen && (
                  <div className="space-y-2 px-4 pb-4">
                    {g.items.length === 0 && <p className="text-sm text-muted-foreground">Em breve.</p>}
                    {g.items.map((it) => (
                      <div key={it.id} className="rounded-lg border p-3">
                        <div className="font-medium">{it.title}</div>
                        {it.description && <p className="text-sm text-muted-foreground">{it.description}</p>}
                        {it.url && (
                          <div className="mt-2 flex gap-2">
                            <a href={it.url} target="_blank" rel="noreferrer">
                              <Button size="sm" variant="outline" className="gap-1"><Eye className="h-4 w-4" />Ler</Button>
                            </a>
                            <a href={it.url} download>
                              <Button size="sm" className="gap-1"><Download className="h-4 w-4" />Baixar</Button>
                            </a>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </Card>
      )}
    </div>
  );
}
