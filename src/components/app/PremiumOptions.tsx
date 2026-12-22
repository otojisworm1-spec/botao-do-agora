import { Button } from "@/components/ui/button";
import { ANNUAL_REGULAR, MONTHLY, brl, getAnnualOffer, type BillingCycle } from "@/lib/offers";
import { BlackNovemberCountdown, useIsBlackNovember } from "./BlackNovemberOffer";

/** Monthly vs annual Premium choices, shared by every upgrade surface. */
export function PremiumOptions({ onChoose, disabled }: { onChoose: (c: BillingCycle) => void; disabled?: boolean }) {
  const promo = useIsBlackNovember();
  const annual = getAnnualOffer(promo ? new Date(0) : new Date(8.64e15));
  return (
    <div className="space-y-3">
      {promo && <BlackNovemberCountdown />}
      <div className="rounded-xl border-2 border-primary p-4 space-y-2 relative">
        <span className="absolute -top-3 left-3 rounded-full bg-primary text-primary-foreground text-xs font-semibold px-2 py-0.5">
          {promo ? "🖤 Oferta Black November" : "Mais econômico"}
        </span>
        <div className="text-sm font-medium pt-1">Premium Anual</div>
        <div className="flex items-baseline gap-2">
          {promo && <span className="text-sm text-muted-foreground line-through">{brl(ANNUAL_REGULAR.monthlyCents)}/mês</span>}
          <span className="text-2xl font-bold">{brl(annual.monthlyCents)}<span className="text-sm font-normal">/mês</span></span>
        </div>
        <div className="text-xs text-muted-foreground">
          {promo && <span className="line-through mr-1">{brl(ANNUAL_REGULAR.totalCents)}</span>}
          {brl(annual.totalCents)} por 12 meses · até 12x no cartão, ou à vista no débito, boleto ou Pix
        </div>
        {promo && <div className="text-xs font-semibold text-primary">Valor válido somente até 30 de novembro.</div>}
        <Button className="w-full rounded-full" disabled={disabled} onClick={() => onChoose("annual")}>
          Quero o Premium Anual
        </Button>
      </div>
      <div className="rounded-xl border p-4 space-y-2">
        <div className="text-sm font-medium">Premium Mensal</div>
        <div className="text-xl font-semibold">{brl(MONTHLY.totalCents)}<span className="text-sm font-normal">/mês</span></div>
        <div className="text-xs text-muted-foreground">Assinatura no cartão de crédito · cancele quando quiser</div>
        <Button variant="outline" className="w-full rounded-full" disabled={disabled} onClick={() => onChoose("monthly")}>
          Assinar mensal
        </Button>
      </div>
    </div>
  );
}
