import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { changePlan } from "@/utils/payments.functions";
import { getStripeEnvironment } from "@/lib/stripe";
import { PLAN_LABELS, type PlanCode } from "@/lib/plans";

export function PlanDowngradeDialog({
  targetPlan,
  currentPlan,
  onOpenChange,
  onDone,
}: {
  targetPlan: PlanCode | null;
  currentPlan: PlanCode;
  onOpenChange: (v: boolean) => void;
  onDone: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const run = useServerFn(changePlan);

  const isFree = targetPlan === "free";

  const confirm = async () => {
    if (!targetPlan) return;
    setBusy(true);
    try {
      const res = await run({ data: { targetPlan, environment: getStripeEnvironment() } });
      if ("error" in res && res.error) throw new Error(res.error);
      toast.success(
        isFree ? "Sua assinatura foi encerrada." : `Plano alterado para ${PLAN_LABELS[targetPlan]}.`,
      );
      qc.invalidateQueries();
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível alterar seu plano.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={!!targetPlan} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md bg-background">
        <DialogHeader>
          <DialogTitle className="text-xl">Antes de você mudar...</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-sm text-foreground/90">
          <p>
            Você está saindo do plano <strong>{PLAN_LABELS[currentPlan]}</strong> para o plano{" "}
            <strong>{targetPlan ? PLAN_LABELS[targetPlan] : ""}</strong>.
          </p>
          {isFree ? (
            <p className="text-muted-foreground">
              Você perderá o acesso ilimitado às atividades e voltará a ter uma sessão gratuita a cada 24 horas.
            </p>
          ) : (
            <p className="text-muted-foreground">
              Você perderá o acesso ao Assistente de Voz com IA, mas continuará com atividades ilimitadas.
            </p>
          )}
          <p>Podemos continuar cuidando de você com o plano atual — a escolha é sua.</p>
        </div>
        <div className="flex flex-col gap-2 pt-2">
          <Button variant="outline" className="rounded-full" onClick={() => onOpenChange(false)} disabled={busy}>
            Quero continuar no {PLAN_LABELS[currentPlan]}
          </Button>
          <Button
            variant="ghost"
            className="rounded-full text-destructive hover:text-destructive"
            onClick={confirm}
            disabled={busy}
          >
            {busy ? "Alterando..." : "Confirmar mudança"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
