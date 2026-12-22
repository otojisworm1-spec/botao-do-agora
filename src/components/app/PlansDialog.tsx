import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { getProfile } from "@/lib/activities.functions";
import { PLAN_BENEFITS, normalizePlan, type PlanCode } from "@/lib/plans";
import type { BillingCycle } from "@/lib/offers";
import { PlanDowngradeDialog } from "./PlanDowngradeDialog";
import { PremiumOptions } from "./PremiumOptions";
import { trackEvent } from "@/lib/analytics";

export function PlansDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const nav = useNavigate();
  const [downgradeTo, setDowngradeTo] = useState<PlanCode | null>(null);
  const { data } = useQuery({ queryKey: ["profile"], queryFn: () => getProfile(), enabled: open });
  useEffect(() => {
    if (open) trackEvent("plans_viewed", "subscription");
  }, [open]);
  const current = normalizePlan(data?.subscription?.plan_code);
  const isPremium = current === "premium";

  const choose = (cycle: BillingCycle) => {
    trackEvent("plan_upgrade_started", "subscription", "premium", { from_plan: current, cycle });
    onOpenChange(false);
    nav({ to: "/checkout", search: { plan: "premium", cycle } });
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto bg-background">
          <DialogHeader>
            <DialogTitle className="text-2xl text-center">🌿 Fazer Upgrade Para Premium</DialogTitle>
          </DialogHeader>
          <p className="text-center text-muted-foreground text-sm">
            Calma ao alcance de um toque, todos os dias — sem limites.
          </p>

          <div className="grid gap-4 md:grid-cols-2 pt-2">
            <div className="rounded-2xl border border-calm p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">Free</h3>
                {current === "free" && <Badge variant="secondary">Plano atual</Badge>}
              </div>
              <div className="text-xl font-semibold">Gratuito</div>
              <ul className="space-y-2 text-sm flex-1">
                {PLAN_BENEFITS.free.map((b) => (
                  <li key={b} className="flex gap-2"><span className="text-primary">✓</span><span>{b}</span></li>
                ))}
              </ul>
              {isPremium && (
                <Button variant="secondary" className="w-full rounded-full" onClick={() => setDowngradeTo("free")}>
                  Mudar para Free
                </Button>
              )}
            </div>

            <div className="rounded-2xl border border-primary shadow-sm p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">Premium</h3>
                {isPremium && <Badge variant="secondary">Plano atual</Badge>}
              </div>
              <ul className="space-y-2 text-sm">
                {PLAN_BENEFITS.premium.map((b) => (
                  <li key={b} className="flex gap-2"><span className="text-primary">✓</span><span>{b}</span></li>
                ))}
              </ul>
              {isPremium ? (
                <Button variant="outline" disabled className="w-full rounded-full">Seu plano atual</Button>
              ) : (
                <PremiumOptions onChoose={choose} />
              )}
            </div>
          </div>
          <p className="text-center text-xs text-muted-foreground">Pagamento seguro. Cancele a assinatura mensal quando quiser.</p>
        </DialogContent>
      </Dialog>

      <PlanDowngradeDialog
        targetPlan={downgradeTo}
        currentPlan={current}
        onOpenChange={(v) => !v && setDowngradeTo(null)}
        onDone={() => {
          setDowngradeTo(null);
          onOpenChange(false);
        }}
      />
    </>
  );
}
