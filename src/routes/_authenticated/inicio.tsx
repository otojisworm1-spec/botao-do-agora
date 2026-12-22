import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getCooldowns } from "@/lib/activities.functions";
import { getChallengeState, getChallengeInvite } from "@/lib/challenges.functions";
import { localDate } from "@/lib/local-date";
import { normalizePlan } from "@/lib/plans";
import { useAppDialogs } from "@/components/app/DialogsProvider";
import { useGreeting } from "@/hooks/useGreeting";
import { cn } from "@/lib/utils";
import { trackEvent } from "@/lib/analytics";

export const Route = createFileRoute("/_authenticated/inicio")({
  component: HomePage,
});

function HomePage() {
  const { startActivity, openLimit, startChallengeMission, openChallengeInvite } = useAppDialogs();
  const navigate = useNavigate();
  const { data: cooldowns } = useQuery({ queryKey: ["cooldowns"], queryFn: () => getCooldowns() });
  const isFree = normalizePlan(cooldowns?.plan) === "free";
  const homeLocked = isFree && (cooldowns?.home.locked ?? false);
  const greeting = useGreeting("header");
  const encouragement = useGreeting("encouragement", 1);
  const pausePrompt = useGreeting("popup", 2);

  const challengeState = useServerFn(getChallengeState);
  const inviteCheck = useServerFn(getChallengeInvite);

  const { data: challengeData } = useQuery({
    queryKey: ["challenge"],
    queryFn: () => challengeState({ data: { localDate: localDate() } }),
  });
  const { data: invite } = useQuery({
    queryKey: ["challenge-invite"],
    queryFn: () => inviteCheck(),
  });

  useEffect(() => {
    if (invite?.eligible) {
      trackEvent("challenge_invite_shown", "challenge");
      openChallengeInvite();
    }
  }, [invite?.eligible, openChallengeInvite]);

  const challenge = challengeData?.challenge;
  const participation = challengeData?.participation;
  const showChallengeCard = !!challenge && !!participation && participation.status !== "completed";
  const doneDays = participation?.completedDays.length ?? 0;

  const onMainClick = () => {
    trackEvent("now_button_pressed", "now_button", null, {
      locked: homeLocked,
      plan: cooldowns?.plan ?? null,
    });
    if (homeLocked) {
      trackEvent("now_button_blocked", "now_button", null, { reason: "cooldown" });
      openLimit();
      return;
    }
    startActivity("home", "now_button");
  };


  return (
    <div className="min-h-[calc(100vh-3.5rem)] flex flex-col items-center justify-center px-6 gap-8 bg-gradient-to-b from-background to-calm/40">
      <div className="text-center max-w-md space-y-1">
        <h1 className="text-xl font-semibold">{greeting}</h1>
        <p className="text-muted-foreground text-sm">{encouragement}</p>
      </div>
      <button
        onClick={onMainClick}
        data-tour="home-main"
        className={cn(
          "home-cta relative rounded-full h-64 w-64 md:h-80 md:w-80 text-cta-foreground transition-all duration-150 text-2xl md:text-3xl font-semibold px-8",
          homeLocked ? "opacity-50 cursor-not-allowed" : "hover:brightness-105 active:translate-y-1",
        )}
      >
        Retornar<br />para o presente
      </button>
      <Button variant="ghost" data-tour="home-pause" onClick={() => startActivity("pausa", "home_secondary")}>
        {pausePrompt}
      </Button>

      {showChallengeCard && (
        <Card className="w-full max-w-md space-y-3 p-5">
          <button
            type="button"
            className="text-left"
            onClick={() => navigate({ to: "/desafio" })}
          >
            <h2 className="font-medium">🎯 {challenge!.name}</h2>
            <p className="text-xs text-muted-foreground">
              Dia {Math.min(participation!.currentDay, challenge!.durationDays)} de{" "}
              {challenge!.durationDays}
            </p>
          </button>
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${Math.round((doneDays / challenge!.durationDays) * 100)}%` }}
            />
          </div>
          {participation!.completedToday ? (
            <p className="text-sm text-muted-foreground">
              Missão de hoje concluída. Volte amanhã. 🌿
            </p>
          ) : (
            <Button
              className="w-full rounded-full"
              onClick={() => void startChallengeMission("home_card")}
            >
              Fazer missão de hoje
            </Button>
          )}
        </Card>
      )}
    </div>

  );
}
