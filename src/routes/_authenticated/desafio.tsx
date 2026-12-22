import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Circle, Lock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAppDialogs } from "@/components/app/DialogsProvider";
import { getChallengeState } from "@/lib/challenges.functions";
import { localDate } from "@/lib/local-date";

export const Route = createFileRoute("/_authenticated/desafio")({
  head: () => ({
    meta: [
      { title: "Desafio de 7 Dias — Botão do Agora" },
      {
        name: "description",
        content: "Sete dias de missões curtas para treinar sua regulação emocional.",
      },
      { property: "og:title", content: "Desafio de 7 Dias — Botão do Agora" },
      {
        property: "og:description",
        content: "Sete dias de missões curtas para treinar sua regulação emocional.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ChallengePage,
});

function ChallengePage() {
  const state = useServerFn(getChallengeState);
  const { startChallengeMission } = useAppDialogs();

  const { data, isLoading } = useQuery({
    queryKey: ["challenge"],
    queryFn: () => state({ data: { localDate: localDate() } }),
  });

  const challenge = data?.challenge;
  const participation = data?.participation;
  const completed = participation?.completedDays ?? [];
  const currentDay = participation?.currentDay ?? 1;
  const progress = challenge ? Math.round((completed.length / challenge.durationDays) * 100) : 0;

  return (
    <>
      <div className="mx-auto w-full max-w-2xl space-y-5 px-4 py-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold">🎯 {challenge?.name ?? "Desafio de 7 Dias"}</h1>
          <p className="text-sm text-muted-foreground">
            {challenge?.description ??
              "Uma missão curtinha por dia para treinar sua regulação emocional."}
          </p>
        </header>

        {isLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}

        {challenge && (
          <Card className="space-y-4 p-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">
                  {completed.length} de {challenge.durationDays} dias
                </span>
                <span className="text-muted-foreground">{progress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progress}%` }} />
              </div>
            </div>

            {participation?.status === "completed" ? (
              <p className="text-sm text-foreground/90">
                Desafio concluído. Você pode recomeçar quando quiser. 🌿
              </p>
            ) : participation?.completedToday ? (
              <p className="text-sm text-foreground/90">
                Missão de hoje concluída. A próxima libera amanhã.
              </p>
            ) : (
              <Button className="w-full rounded-full" onClick={() => void startChallengeMission("desafio")}>
                {participation ? `Fazer missão do dia ${currentDay}` : "Começar o desafio"}
              </Button>
            )}
          </Card>
        )}


        {challenge && (
          <Card className="divide-y divide-border p-0">
            {challenge.days.map((d) => {
              const done = completed.includes(d.dayNumber);
              const locked = !participation || (!done && d.dayNumber > currentDay);
              return (
                <div key={d.dayNumber} className="flex items-center gap-3 p-4">
                  {done ? (
                    <CheckCircle2 className="h-5 w-5 text-primary" />
                  ) : locked ? (
                    <Lock className="h-5 w-5 text-muted-foreground" />
                  ) : (
                    <Circle className="h-5 w-5 text-primary" />
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-medium">Dia {d.dayNumber}</div>
                    <div className="truncate text-sm text-muted-foreground">{d.title}</div>
                  </div>
                </div>
              );
            })}
          </Card>
        )}
      </div>
    </>
  );
}
