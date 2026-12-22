import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { catsQO } from "@/lib/categories.queries";
import { Card } from "@/components/ui/card";
import { Brain, HeartPulse, Lock, Waves, Moon, Sparkles } from "lucide-react";


const iconMap: Record<string, typeof Brain> = {
  home: Sparkles, mente: Brain, corpo: HeartPulse, travado: Lock, sobrecarregado: Waves, dormir: Moon,
};

export const Route = createFileRoute("/_authenticated/intervencao")({
  loader: ({ context }) => context.queryClient.ensureQueryData(catsQO),
  component: IntervencaoPage,
});

function IntervencaoPage() {
  const { data } = useSuspenseQuery(catsQO);
  const cats = data.categories.filter(c => c.code !== "home");

  return (
    <div className="max-w-2xl mx-auto px-6 py-10">
      <h1 className="text-2xl font-semibold mb-6">Escolha uma intervenção</h1>
      <div className="grid gap-3">
        {cats.map(c => {
          const Icon = iconMap[c.code] ?? Sparkles;
          return (
            <Link key={c.code} to="/intervencao/$categoria" params={{ categoria: c.code }}>
              <Card className="p-5 flex items-center gap-4 hover:bg-accent/40 transition-colors border-calm">
                <div className="h-12 w-12 rounded-full bg-calm flex items-center justify-center text-primary">
                  <Icon className="h-6 w-6" />
                </div>
                <span className="text-lg">{c.label}</span>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
