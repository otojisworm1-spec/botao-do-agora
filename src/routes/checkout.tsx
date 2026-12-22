import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo } from "react";
import { EmbeddedCheckoutProvider, EmbeddedCheckout } from "@stripe/react-stripe-js";
import { useServerFn } from "@tanstack/react-start";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getStripe, getStripeEnvironment } from "@/lib/stripe";
import { createCheckoutSession } from "@/utils/payments.functions";
import { PaymentTestModeBanner } from "@/components/PaymentTestModeBanner";
import { PLAN_LABELS } from "@/lib/plans";
import { ANNUAL_REGULAR, MONTHLY, brl, getAnnualOffer } from "@/lib/offers";
import { BlackNovemberCountdown } from "@/components/app/BlackNovemberOffer";
import { trackEvent } from "@/lib/analytics";

export const Route = createFileRoute("/checkout")({
  validateSearch: (search: Record<string, unknown>): { plan: "premium"; cycle: "monthly" | "annual"; status?: string} => ({
    plan: "premium" as const,
    cycle: search.cycle === "monthly" ? ("monthly" as const) : ("annual" as const),
    status: typeof search.status === "string" ? search.status : undefined,
  }),

  component: CheckoutPage,
  head: () => ({
    meta: [
      { title: "Assinar Premium — Botão do Agora" },
      { property: "og:title", content: "Assinar Premium — Botão do Agora" },
      { property: "og:description", content: "Premium mensal ou anual, com oferta Black November." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "description", content: "Escolha seu plano e tenha acesso completo ao Botão do Agora." },
    ],
  }),
});

function CheckoutPage() {
  const nav = useNavigate();
  const { cycle, status } = Route.useSearch();
  const createSession = useServerFn(createCheckoutSession);
  const selected = "premium" as const;
  const annual = getAnnualOffer();

  const fetchClientSecret = useCallback(async (): Promise<string> => {
    const res = await createSession({
      data: {
        cycle,
        returnUrl: `${window.location.origin}/checkout?plan=${selected}&cycle=${cycle}&status=success&session_id={CHECKOUT_SESSION_ID}`,
        environment: getStripeEnvironment(),
      },
    });
    if ("error" in res) {
      trackEvent("checkout_failed", "subscription", selected, { reason: res.error });
      throw new Error(res.error);
    }
    if (!res.clientSecret) throw new Error("Falha ao iniciar pagamento");
    return res.clientSecret;
  }, [createSession, selected, cycle]);

  const options = useMemo(() => ({ fetchClientSecret }), [fetchClientSecret]);


  useEffect(() => {
    trackEvent(
      status === "success" ? "checkout_returned" : "checkout_viewed",
      "subscription",
      selected,
      { status: status ?? null },
    );
  }, [selected, status]);

  if (status === "success") {
    return (
      <div className="min-h-screen flex items-center justify-center px-6 bg-gradient-to-b from-background to-calm/30">
        <Card className="w-full max-w-md p-8 border-calm space-y-4 text-center">
          <h1 className="text-2xl font-semibold">Bem-vindo(a) ao {PLAN_LABELS[selected]} 🌿</h1>
          <p className="text-muted-foreground">Seu acesso está sendo ativado. Pagamentos por boleto podem levar até 3 dias úteis para serem confirmados.</p>
          <Button className="w-full" onClick={() => nav({ to: "/inicio" })}>Ir para o app</Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-calm/30">
      <PaymentTestModeBanner />
      <div className="max-w-2xl mx-auto px-4 py-8 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold">
              Premium {cycle === "annual" ? "Anual" : "Mensal"}
            </h1>
            <div className="text-sm text-muted-foreground">
              {cycle === "annual" ? (
                <>
                  {annual.promo && <span className="line-through mr-1">{brl(ANNUAL_REGULAR.totalCents)}</span>}
                  <strong className="text-foreground">{brl(annual.totalCents)}</strong> por 12 meses ({brl(annual.monthlyCents)}/mês) · até 12x no cartão, débito, boleto ou Pix
                </>
              ) : (
                <>{brl(MONTHLY.totalCents)}/mês no cartão de crédito</>
              )}
            </div>
          </div>
          <Link to="/inicio"><Button variant="outline" size="sm">Voltar</Button></Link>
        </div>
        <div className="flex gap-2">
          <Link to="/checkout" search={{ plan: "premium", cycle: "annual" }}><Button size="sm" variant={cycle === "annual" ? "default" : "outline"}>Anual</Button></Link>
          <Link to="/checkout" search={{ plan: "premium", cycle: "monthly" }}><Button size="sm" variant={cycle === "monthly" ? "default" : "outline"}>Mensal</Button></Link>
        </div>
        {cycle === "annual" && <BlackNovemberCountdown />}
        <div className="rounded-2xl overflow-hidden border border-calm bg-white">
          <EmbeddedCheckoutProvider key={cycle} stripe={getStripe()} options={options}>
            <EmbeddedCheckout />
          </EmbeddedCheckoutProvider>
        </div>
      </div>
    </div>
  );
}
