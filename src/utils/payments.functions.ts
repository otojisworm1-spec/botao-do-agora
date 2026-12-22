import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { priceIdForCycle } from "@/lib/offers";
import { getRequest } from "@tanstack/react-start/server";
import { STRIPE_APP_TAG, createStripeClient, getStripeErrorMessage, serverPaymentsEnv } from "@/lib/stripe.server";

type CheckoutResult = { clientSecret: string } | { error: string };
type OkResult = { ok: true } | { error: string };

async function resolveOrCreateCustomer(
  stripe: ReturnType<typeof createStripeClient>,
  options: { email?: string; userId: string },
): Promise<string> {
  if (!/^[a-zA-Z0-9_-]+$/.test(options.userId)) throw new Error("Invalid userId");
  const found = await stripe.customers.search({
    query: `metadata['userId']:'${options.userId}'`,
    limit: 1,
  });
  if (found.data.length) return found.data[0].id;
  if (options.email) {
    const existing = await stripe.customers.list({ email: options.email, limit: 1 });
    if (existing.data.length) {
      const c = existing.data[0];
      if (c.metadata?.userId !== options.userId) {
        await stripe.customers.update(c.id, { metadata: { ...c.metadata, userId: options.userId } });
      }
      return c.id;
    }
  }
  const created = await stripe.customers.create({
    ...(options.email && { email: options.email }),
    metadata: { app: STRIPE_APP_TAG, userId: options.userId },
  });
  return created.id;
}

const checkoutInput = z.object({
  cycle: z.enum(["monthly", "annual"]),
  returnUrl: z.string().url().max(500),
  // Ignorado: o ambiente vem do servidor (serverPaymentsEnv). Mantido por compatibilidade.
  environment: z.enum(["sandbox", "live"]).optional(),
});

/** Só aceita voltar para o próprio site depois do pagamento. */
function assertSameOrigin(returnUrl: string) {
  const own = new URL(getRequest().url).origin;
  if (new URL(returnUrl).origin !== own) throw new Error("Endereço de retorno inválido.");
}


export const createCheckoutSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => checkoutInput.parse(raw))
  .handler(async ({ data, context }): Promise<CheckoutResult> => {
    try {
      assertSameOrigin(data.returnUrl);
      const stripe = createStripeClient(serverPaymentsEnv());
      const { data: { user } } = await context.supabase.auth.getUser();
      const email = user?.email ?? undefined;

      // Price decided server-side from the cycle + date (Black November cutoff).
      const priceId = priceIdForCycle(data.cycle);
      const prices = await stripe.prices.list({ lookup_keys: [priceId] });
      if (!prices.data.length) return { error: "Preço não encontrado" };
      const stripePrice = prices.data[0];
      const isRecurring = stripePrice.type === "recurring";

      const customerId = await resolveOrCreateCustomer(stripe, { email, userId: context.userId });


      const metadata = {
        app: STRIPE_APP_TAG,
        userId: context.userId,
        priceId,
        cycle: isRecurring ? "monthly" : "annual",
      };
      const session = await stripe.checkout.sessions.create({
        line_items: [{ price: stripePrice.id, quantity: 1 }],
        mode: isRecurring ? "subscription" : "payment",
        ui_mode: "embedded_page",
        return_url: data.returnUrl,
        customer: customerId,
        metadata,
        ...(isRecurring
          ? { subscription_data: { metadata }, payment_method_types: ["card"] }
          : {
              // Annual: credit card up to 12x, debit/boleto/Pix paid in full.
              payment_method_types: ["card", "boleto", "pix"],
              payment_method_options: { card: { installments: { enabled: true } } },
              payment_intent_data: { description: "Premium Anual — Botão do Agora", metadata },
            }),
      });

      return { clientSecret: session.client_secret ?? "" };
    } catch (error) {
      console.error("createCheckoutSession error", error);
      return { error: getStripeErrorMessage(error) };
    }
  });

export const cancelSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ environment: z.enum(["sandbox", "live"]).optional() }).parse(raw))
  .handler(async ({ data, context }): Promise<OkResult> => {
    try {
      const { data: sub, error } = await context.supabase
        .from("subscriptions")
        .select("stripe_subscription_id")
        .eq("user_id", context.userId)
        .maybeSingle();
      if (error) throw error;

      const stripe = createStripeClient(serverPaymentsEnv());

      if (sub?.stripe_subscription_id) {
        try {
          await stripe.subscriptions.cancel(sub.stripe_subscription_id);
        } catch (e: any) {
          // If already canceled or missing on Stripe, continue to local downgrade.
          const msg = getStripeErrorMessage(e).toLowerCase();
          if (!msg.includes("no such") && !msg.includes("canceled")) throw e;
        }
      }

      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin
        .from("subscriptions")
        .upsert({
          user_id: context.userId,
          plan_code: "free",
          status: "active",
          stripe_subscription_id: null,
          cancel_at_period_end: false,
          current_period_end: null,
          current_period_start: null,
          updated_at: new Date().toISOString(),
        }, { onConflict: "user_id" });

      return { ok: true };
    } catch (error) {
      console.error("cancelSubscription error", error);
      return { error: getStripeErrorMessage(error) };
    }
  });

/** Downgrade to a lower (still paid) tier, or to free by cancelling. */
export const changePlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) =>
    z.object({
      targetPlan: z.enum(["free", "premium"]),
      environment: z.enum(["sandbox", "live"]).optional(),
    }).parse(raw),
  )
  .handler(async ({ data, context }): Promise<OkResult> => {
    try {
      const { data: sub, error } = await context.supabase
        .from("subscriptions")
        .select("stripe_subscription_id")
        .eq("user_id", context.userId)
        .maybeSingle();
      if (error) throw error;

      const stripe = createStripeClient(serverPaymentsEnv());
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

      if (data.targetPlan === "free") {
        if (sub?.stripe_subscription_id) {
          try {
            await stripe.subscriptions.cancel(sub.stripe_subscription_id);
          } catch (e: unknown) {
            const msg = getStripeErrorMessage(e).toLowerCase();
            if (!msg.includes("no such") && !msg.includes("canceled")) throw e;
          }
        }
        await supabaseAdmin.from("subscriptions").upsert({
          user_id: context.userId,
          plan_code: "free",
          status: "active",
          stripe_subscription_id: null,
          cancel_at_period_end: false,
          current_period_end: null,
          current_period_start: null,
          updated_at: new Date().toISOString(),
        }, { onConflict: "user_id" });
        return { ok: true };
      }

      if (!sub?.stripe_subscription_id) return { error: "Nenhuma assinatura ativa encontrada." };

      const lookupKey = "premium_monthly";
      const prices = await stripe.prices.list({ lookup_keys: [lookupKey] });
      if (!prices.data.length) return { error: "Preço não encontrado" };

      const current = await stripe.subscriptions.retrieve(sub.stripe_subscription_id);
      const itemId = current.items.data[0]?.id;
      if (!itemId) return { error: "Assinatura sem itens" };

      await stripe.subscriptions.update(sub.stripe_subscription_id, {
        items: [{ id: itemId, price: prices.data[0].id }],
        proration_behavior: "create_prorations",
        metadata: { app: STRIPE_APP_TAG, userId: context.userId },
      });

      await supabaseAdmin.from("subscriptions").upsert({
        user_id: context.userId,
        plan_code: data.targetPlan,
        status: "active",
        price_id: lookupKey,
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id" });

      return { ok: true };
    } catch (error) {
      console.error("changePlan error", error);
      return { error: getStripeErrorMessage(error) };
    }
  });
