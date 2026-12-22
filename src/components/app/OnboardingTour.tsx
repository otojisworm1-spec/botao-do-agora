import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { completeOnboarding, getOnboardingState } from "@/lib/onboarding.functions";
import { useAppDialogs } from "./DialogsProvider";

/**
 * First-access guided tour. Each step points at an element marked with
 * data-tour and advances on: the user clicking it ("click"), the "Próximo"
 * button ("next"), the end of an activity ("activity") or reaching a route.
 * Missing targets are skipped so admin menu changes never block the tour.
 */
type Step = {
  target?: string;
  text?: string;
  advance: "click" | "next" | "activity" | "final";
  scroll?: boolean;
  route?: string;
};

const PLAN_MSG =
  "No plano Premium você tem acesso ilimitado a este recurso, no plano free você pode fazer uma atividade por dia";

const STEPS: Step[] = [
  { target: '[data-tour="home-main"]', route: "/inicio", text: "Clique aqui para realizar uma atividade para voltar sua atenção ao presente", advance: "click" },
  { advance: "activity" },
  { text: PLAN_MSG, advance: "next" },
  { target: '[data-tour="home-pause"]', route: "/inicio", text: "Clique aqui para receber uma atividade de pausa, essas atividades ajudam a dar uma tranquilizada quando temos muitas coisas para fazer", advance: "click" },
  { advance: "activity" },
  { text: PLAN_MSG, advance: "next" },
  { target: '[data-tour="menu-trigger"]', text: "Clique aqui para revelar o menu lateral.", advance: "click" },
  { target: '[data-tour="menu-cat-home"]', text: "Essas são as mesmas atividades que você já viu no começo do app", advance: "next" },
  { target: '[data-tour="menu-cat-ancoragem"]', text: 'A partir desta opção começam os recursos premium, mas você pode dar uma olhada, clique em "Ancorar" para mostrar as atividades dentro dessa categoria', advance: "click" },
  { target: '[data-tour="menu-cat-recuperar"]', text: 'Cada categoria oferece um conjunto de atividades que atende a uma necessidade diferente, clique em "Recuperar" para ver as atividades dentro desta categoria.', advance: "click" },
  { target: '[data-tour^="menu-sub-Gratid"]', text: "As atividades em cinza não estão disponíveis no momento, mas logo estarão, por exemplo, em alguns dias você poderá realizar atividades que exercitam a gratidão dentro dessa opção.", advance: "next" },
  { target: '[data-tour="menu-sys-desafio_7_dias"]', text: "Aqui você pode começar o desafio de 7 dias para regular as emoções", advance: "next", scroll: true },
  { target: '[data-tour="menu-sys-pdfs"]', text: "Aqui você pode acessar atividades específicas de cada categoria em PDF para baixar, imprimir e visualizar", advance: "next", scroll: true },
  { target: '[data-tour="menu-sys-assistant"]', text: "Aqui você pode conversar com nosso assistente de voz quando você tiver alguma dúvida", advance: "next", scroll: true },
  { target: '[data-tour="menu-sys-history"]', text: "Aqui, você pode acompanhar seu progresso.", advance: "next", scroll: true },
  { target: '[data-tour="menu-sys-personalization"]', text: "Aqui você pode deixar o App a sua cara", advance: "next", scroll: true },
  { target: '[data-tour="menu-sys-journal"]', text: "Aqui você pode registrar sua experiência e se expressar, e não se preocupe, apenas você tem acesso ao que você escreve nesse espaço.", advance: "next", scroll: true },
  { target: '[data-tour="menu-sheet"] > button.absolute', text: "Clique aqui para fechar o menu lateral", advance: "click" },
  { target: '[data-tour="header-profile"]', text: "Clique aqui para acessar as suas informações.", advance: "click" },
  { target: '[data-tour="profile-data"]', route: "/perfil", text: "Aqui você pode atualizar os seus dados", advance: "next", scroll: true },
  { target: '[data-tour="profile-plan"]', route: "/perfil", text: "Aqui você pode assinar o plano premium para ter acesso a todos os recursos do app ou voltar para o plano gratuito se preferir", advance: "next", scroll: true },
  { target: '[data-tour="header-home"]', text: "Clique aqui para retornar ao início", advance: "click" },
  { text: "Pronto, agora é com você, o que você quer fazer agora?", advance: "final" },
];

export function OnboardingTour({ drawerOpen }: { drawerOpen: boolean }) {
  const qc = useQueryClient();
  const nav = useNavigate();
  const { openPlans } = useAppDialogs();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { data } = useQuery({ queryKey: ["onboarding"], queryFn: () => getOnboardingState(), staleTime: Infinity });
  const [index, setIndex] = useState(0);
  const [active, setActive] = useState(false);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const missingSince = useRef<number | null>(null);
  const step = STEPS[index];

  useEffect(() => {
    if (data && !data.completed) setActive(true);
  }, [data]);

  const finish = useCallback(
    async (thenPlans = false) => {
      setActive(false);
      qc.setQueryData(["onboarding"], { completed: true });
      await completeOnboarding().catch(() => {});
      nav({ to: "/inicio" });
      if (thenPlans) window.setTimeout(openPlans, 300);
    },
    [qc, nav, openPlans],
  );

  const next = useCallback(() => {
    missingSince.current = null;
    setRect(null);
    setIndex((i) => Math.min(i + 1, STEPS.length - 1));
  }, []);

  /** "ok": goes to the next balloon, jumping over silent wait-for-activity steps. */
  const ok = useCallback(() => {
    missingSince.current = null;
    setRect(null);
    setIndex((i) => {
      let n = Math.min(i + 1, STEPS.length - 1);
      while (STEPS[n]?.advance === "activity" && n < STEPS.length - 1) n = Math.min(n + 1, STEPS.length - 1);
      return n;
    });
  }, []);

  // Wait for the end of an activity.
  useEffect(() => {
    if (!active || step.advance !== "activity") return;
    const on = () => next();
    window.addEventListener("bda:activity-finished", on);
    return () => window.removeEventListener("bda:activity-finished", on);
  }, [active, step, next]);

  // Track the target position; skip it if it never shows up.
  useLayoutEffect(() => {
    if (!active || !step.target) return;
    let raf = 0;
    let scrolled = false;
    const loop = () => {
      const routeOk = !step.route || pathname === step.route;
      const el = routeOk ? (document.querySelector(step.target!) as HTMLElement | null) : null;
      if (el && el.getBoundingClientRect().width > 0) {
        if (step.scroll && !scrolled) {
          el.scrollIntoView({ block: "center", behavior: "smooth" });
          scrolled = true;
        }
        missingSince.current = null;
        setRect(el.getBoundingClientRect());
      } else {
        setRect(null);
        if (routeOk) {
          missingSince.current ??= Date.now();
          if (Date.now() - missingSince.current > 2500) return next();
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [active, step, pathname, drawerOpen, next]);

  // Click-to-advance steps.
  useEffect(() => {
    if (!active || step.advance !== "click" || !step.target) return;
    const on = (e: MouseEvent) => {
      const el = document.querySelector(step.target!);
      if (el && e.target instanceof Node && el.contains(e.target)) window.setTimeout(next, 50);
    };
    document.addEventListener("click", on, true);
    return () => document.removeEventListener("click", on, true);
  }, [active, step, next]);

  if (!active || typeof document === "undefined" || step.advance === "activity") return null;
  if (step.target && !rect) return null;

  const pad = 8;
  const bubbleW = Math.min(320, window.innerWidth - 24);
  let top = window.innerHeight / 2 - 80;
  let left = window.innerWidth / 2 - bubbleW / 2;
  if (rect) {
    const below = rect.bottom + 14;
    top = below + 170 < window.innerHeight ? below : Math.max(12, rect.top - 14 - 170);
    left = Math.min(Math.max(12, rect.left + rect.width / 2 - bubbleW / 2), window.innerWidth - bubbleW - 12);
  }

  return createPortal(
    <>
      <div
        aria-hidden
        className="fixed z-[200] rounded-2xl transition-all duration-200 pointer-events-none"
        style={
          rect
            ? { top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2, borderRadius: Math.abs(rect.width - rect.height) < 4 && rect.width > 120 ? "50%" : undefined, boxShadow: "0 0 0 9999px color-mix(in oklab, black 55%, transparent)" }
            : { inset: 0, background: "color-mix(in oklab, black 55%, transparent)" }
        }
      />
      <div
        data-tour-bubble
        role="dialog"
        className="fixed z-[201] rounded-2xl bg-popover text-popover-foreground shadow-2xl border p-4 space-y-3 pointer-events-auto animate-in fade-in zoom-in-95"
        style={{ top, left, width: bubbleW }}
      >
        <p className="text-sm leading-relaxed">{step.text}</p>
        {step.advance === "final" ? (
          <div className="flex flex-col gap-2">
            <Button className="rounded-full" onClick={() => void finish(false)}>Explorar o App</Button>
            <Button variant="outline" className="rounded-full" onClick={() => void finish(true)}>Conhecer plano premium</Button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <button className="text-xs text-muted-foreground underline" onClick={() => void finish(false)}>
              Pular tutorial
            </button>
            <Button size="sm" className="rounded-full" onClick={ok}>ok</Button>
          </div>
        )}
      </div>
    </>,
    document.body,
  );
}
