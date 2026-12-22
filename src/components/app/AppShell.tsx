import { useState, useEffect, type ReactNode } from "react";
import { Link, useRouter, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Menu, Home, User, DoorOpen, Lock, ChevronDown, ChevronRight } from "lucide-react";
import { Sheet, SheetContent, SheetTrigger, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { hasPlan, normalizePlan } from "@/lib/plans";
import { DialogsProvider, useAppDialogs } from "./DialogsProvider";
import { getCooldowns } from "@/lib/activities.functions";
import { listMenu } from "@/lib/flows.functions";
import { resolveMenuIcon } from "@/lib/menu-icons";
import { cn } from "@/lib/utils";
import { trackEvent, flushEvents } from "@/lib/analytics";
import { OnboardingTour } from "./OnboardingTour";

const cooldownsQuery = {
  queryKey: ["cooldowns"] as const,
  queryFn: () => getCooldowns(),
};

const menuQuery = {
  queryKey: ["menu"] as const,
  queryFn: () => listMenu(),
};

function DrawerNav({ onClose, initialExpanded }: { onClose: () => void; initialExpanded?: boolean }) {
  const { startActivity, openPlans, openVoiceAssistantLocked, openHistory } = useAppDialogs();
  const { data: cooldowns } = useQuery(cooldownsQuery);
  const { data: menu } = useQuery(menuQuery);
  const nav = useNavigate();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const plan = normalizePlan(cooldowns?.plan);
  const isFree = plan === "free";

  const categories = menu?.categories ?? [];
  const systemItems = menu?.systemItems ?? [];

  useEffect(() => {
    if (!initialExpanded) return;
    const first = categories.find((c) => c.isClickable && c.entries.length > 1);
    if (first) setExpanded((e) => ({ ...e, [first.code]: true }));
  }, [initialExpanded, menu]); // eslint-disable-line react-hooks/exhaustive-deps

  const item = (opts: {
    icon: any; label: string; onClick: () => void; locked?: boolean; lockedFeature?: "voice" | "plan"; disabled?: boolean; key?: string; tour?: string;
  }) => (
    <button
      key={opts.key ?? opts.label}
      data-tour={opts.tour}
      disabled={opts.disabled}
      onClick={() => {
        if (opts.locked) {
          if (opts.lockedFeature === "voice") openVoiceAssistantLocked();
          else openPlans();
          return;
        }
        opts.onClick();
        onClose();
      }}
      className={cn(
        "w-full flex items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors",
        opts.disabled ? "opacity-40 cursor-default" : "hover:bg-accent",
        opts.locked && "opacity-70",
      )}
    >
      <opts.icon className="h-5 w-5 text-primary" />
      <span className="flex-1">{opts.label}</span>
      {opts.locked && <Lock className="h-4 w-4 text-muted-foreground" />}
    </button>
  );

  const systemAction = (key: string) => {
    switch (key) {
      case "assistant": return () => nav({ to: "/assistente" });
      case "history": return openHistory;
      case "personalization": return () => nav({ to: "/personalizar" });
      case "journal": return () => nav({ to: "/diario" });
      case "pdfs": return () => nav({ to: "/pdfs" });
      case "challenge":
      case "desafio_7_dias": return () => nav({ to: "/desafio" });

      default: return () => {};
    }
  };

  return (
    <nav className="mt-6 flex flex-col gap-1">
      {categories.map((cat) => {
        const Icon = resolveMenuIcon(cat.icon);

        if (!cat.isClickable) {
          return (
            <div key={cat.code} className="flex flex-col">
              <div className="flex items-center gap-3 px-3 pt-4 pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <Icon className="h-4 w-4" />
                <span>{cat.label}</span>
              </div>
            </div>
          );
        }

        if (cat.entries.length === 1) {
          const entry = cat.entries[0];
          return item({
            key: cat.code,
            tour: `menu-cat-${cat.code}`,
            icon: Icon,
            label: cat.label,
            disabled: !entry.isClickable,
            onClick: () => entry.flowSlug && startActivity(entry.flowSlug, "menu"),
            locked: !hasPlan(plan, entry.requiredPlan ?? (entry.isPremium ? "premium" : "free")),
          });
        }

        if (cat.entries.length === 0) {
          return item({ key: cat.code, icon: Icon, label: cat.label, disabled: true, onClick: () => {} });
        }

        const isOpen = !!expanded[cat.code];
        return (
          <div key={cat.code}>
            <button
              data-tour={`menu-cat-${cat.code}`}
              onClick={() => setExpanded((e) => ({ ...e, [cat.code]: !e[cat.code] }))}
              className="w-full flex items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-accent transition-colors"
            >
              <Icon className="h-5 w-5 text-primary" />
              <span className="flex-1">{cat.label}</span>
              {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </button>
            {isOpen && (
              <div className="ml-4 flex flex-col gap-1 border-l border-border/60 pl-3">
                {cat.entries.map((entry) =>
                  item({
                    key: entry.subcategoryId,
                    tour: `menu-sub-${entry.label}`,
                    icon: resolveMenuIcon(cat.icon),
                    label: entry.label,
                    disabled: !entry.isClickable,
                    onClick: () => entry.flowSlug && startActivity(entry.flowSlug, "menu"),
                    locked: !hasPlan(plan, entry.requiredPlan ?? (entry.isPremium ? "premium" : "free")),
                  }),
                )}
              </div>
            )}
          </div>
        );
      })}

      {systemItems.map((s) =>
        item({
          key: s.id,
          tour: `menu-sys-${s.key}`,
          icon: resolveMenuIcon(s.icon),
          label: s.label,
          disabled: !s.isClickable,
          locked: !hasPlan(plan, s.requiredPlan ?? (s.requiresPremium ? "premium" : "free")),
          lockedFeature: s.key === "assistant" ? ("voice" as const) : ("plan" as const),
          onClick: systemAction(s.key),
        }),
      )}
    </nav>
  );
}

function ShellInner({ children }: { children: ReactNode }) {
  const [confirmExit, setConfirmExit] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [initialExpanded, setInitialExpanded] = useState(false);
  const router = useRouter();
  const qc = useQueryClient();
  const { drawerRequest, consumeDrawerRequest } = useAppDialogs();

  useEffect(() => {
    if (drawerRequest.open) {
      setInitialExpanded(drawerRequest.expandSpecific);
      setDrawerOpen(true);
      consumeDrawerRequest();
    }
  }, [drawerRequest.nonce]); // eslint-disable-line

  const handleSignOut = async () => {
    trackEvent("logout", "account");
    flushEvents();
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    router.navigate({ to: "/login", replace: true });
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="sticky top-0 z-40 h-14 border-b border-border bg-background/80 backdrop-blur flex items-center px-3 gap-2">
        <Sheet open={drawerOpen} onOpenChange={(v) => { setDrawerOpen(v); if (!v) setInitialExpanded(false); }}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Abrir menu" data-tour="menu-trigger">
              <Menu />
            </Button>
          </SheetTrigger>
          <SheetContent
            side="left"
            className="w-80 overflow-y-auto"
            data-tour="menu-sheet"
            onInteractOutside={(e) => {
              if ((e.target as HTMLElement | null)?.closest?.("[data-tour-bubble]")) e.preventDefault();
            }}
          >
            <SheetHeader>
              <SheetTitle>Menu</SheetTitle>
            </SheetHeader>
            <DrawerNav onClose={() => setDrawerOpen(false)} initialExpanded={initialExpanded} />
          </SheetContent>
        </Sheet>


        <div className="flex-1 flex items-center justify-center gap-2">
          <img src="/favicon.png" alt="" width={28} height={28} className="h-7 w-7" />
          <span className="font-semibold tracking-tight">Botão do Agora</span>
        </div>

        <Link to="/inicio" aria-label="Início" data-tour="header-home">
          <Button variant="ghost" size="icon"><Home /></Button>
        </Link>
        <Link to="/perfil" aria-label="Perfil" data-tour="header-profile">
          <Button variant="ghost" size="icon"><User /></Button>
        </Link>
        <Button variant="ghost" size="icon" aria-label="Sair" onClick={() => setConfirmExit(true)}>
          <DoorOpen />
        </Button>
      </header>

      <main className="flex-1">{children}</main>
      <OnboardingTour drawerOpen={drawerOpen} />

      <AlertDialog open={confirmExit} onOpenChange={setConfirmExit}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Quer mesmo sair da sessão?</AlertDialogTitle>
            <AlertDialogDescription>
              Você pode voltar quando quiser. Estamos aqui.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Não!</AlertDialogCancel>
            <AlertDialogAction onClick={handleSignOut}>Sim!</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <DialogsProvider>
      <ShellInner>{children}</ShellInner>
    </DialogsProvider>
  );
}
