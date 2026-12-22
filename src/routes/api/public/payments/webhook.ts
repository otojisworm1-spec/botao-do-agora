import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { type StripeEnv, isAppStripeObject, serverPaymentsEnv, verifyWebhook } from "@/lib/stripe.server";
import { trackServerEvent } from "@/lib/analytics.server";

import type { Database } from "@/integrations/supabase/types";

let _supabase: ReturnType<typeof createClient<Database>> | null = null;
function getSupabase() {
  if (!_supabase) {
    _supabase = createClient<Database>(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  }
  return _supabase;
}

function planCodeFromPrice(priceLookupKey?: string | null): string {
  if (!priceLookupKey) return "free";
  if (priceLookupKey.startsWith("premium") || priceLookupKey.startsWith("pro")) return "premium";
  return "premium";
}

async function upsertFromSubscription(sub: any, env: StripeEnv, eventType: string) {
  const userId = sub.metadata?.userId;
  if (!userId) {
    console.error("subscription without userId metadata", sub.id);
    return;
  }

  const item = sub.items?.data?.[0];
  const priceLookup = item?.price?.lookup_key || null;
  const periodStart = item?.current_period_start ?? sub.current_period_start;
  const periodEnd = item?.current_period_end ?? sub.current_period_end;
  const isCanceled = sub.status === "canceled";
  const periodEndIso = periodEnd ? new Date(periodEnd * 1000).toISOString() : null;

  await getSupabase().from("subscriptions").upsert({
    user_id: userId,
    plan_code: isCanceled ? "free" : planCodeFromPrice(priceLookup),
    status: isCanceled ? "active" : sub.status,
    stripe_customer_id: sub.customer,
    stripe_subscription_id: isCanceled ? null : sub.id,
    price_id: priceLookup,
    cancel_at_period_end: sub.cancel_at_period_end ?? false,
    current_period_start: periodStart ? new Date(periodStart * 1000).toISOString() : null,
    current_period_end: periodEndIso,
    environment: env,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });

  const planCode = isCanceled ? "free" : planCodeFromPrice(priceLookup);
  await trackServerEvent(getSupabase(), userId, "subscription_updated", "subscription", planCode, {
    stripe_status: sub.status,
    canceled: isCanceled,
    cancel_at_period_end: sub.cancel_at_period_end ?? false,
    price_id: priceLookup,
    environment: env,
    current_period_end: periodEndIso,
  });

  // Subscription lifecycle emails (idempotent per Stripe event).
  const { sendAppEmail } = await import("@/lib/emails.server");
  const db = getSupabase() as unknown as Parameters<typeof sendAppEmail>[0]["supabase"];

  if (eventType === "customer.subscription.created" && sub.status === "active") {
    await sendAppEmail({
      templateName: "subscription-active",
      userId,
      supabase: db,
      idempotencyKey: `sub_active_${sub.id}`,
      templateData: { planName: planCode, renewalDate: periodEndIso },
    });
  } else if (isCanceled || eventType === "customer.subscription.deleted") {
    await sendAppEmail({
      templateName: "subscription-expired",
      userId,
      supabase: db,
      idempotencyKey: `sub_expired_${sub.id}`,
      templateData: { planName: planCodeFromPrice(priceLookup) },
    });
  } else if (sub.cancel_at_period_end) {
    await sendAppEmail({
      templateName: "subscription-canceled",
      userId,
      supabase: db,
      idempotencyKey: `sub_canceled_${sub.id}_${periodEndIso ?? "na"}`,
      templateData: { planName: planCode, endDate: periodEndIso },
    });
  }
}

/** Annual Premium is a one-off payment granting 12 months of access. */
async function grantAnnual(session: any, env: StripeEnv) {
  if (session.mode !== "payment" || session.metadata?.cycle !== "annual") return;
  const userId = session.metadata?.userId;
  if (!userId) return;
  const start = new Date();
  const end = new Date(start);
  end.setFullYear(end.getFullYear() + 1);
  await getSupabase().from("subscriptions").upsert({
    user_id: userId,
    plan_code: "premium",
    status: "active",
    stripe_customer_id: session.customer ?? null,
    stripe_subscription_id: null,
    price_id: session.metadata?.priceId ?? "premium_annual",
    cancel_at_period_end: true,
    current_period_start: start.toISOString(),
    current_period_end: end.toISOString(),
    environment: env,
    updated_at: start.toISOString(),
  }, { onConflict: "user_id" });
  await trackServerEvent(getSupabase(), userId, "subscription_updated", "subscription", "premium", {
    cycle: "annual", price_id: session.metadata?.priceId ?? null, environment: env,
    amount_total: session.amount_total ?? null,
  });
  const { sendAppEmail } = await import("@/lib/emails.server");
  await sendAppEmail({
    templateName: "subscription-active",
    userId,
    supabase: getSupabase() as unknown as Parameters<typeof sendAppEmail>[0]["supabase"],
    idempotencyKey: `annual_active_${session.id}`,
    templateData: { planName: "premium", renewalDate: end.toISOString() },
  });
}

async function handleWebhook(req: Request, env: StripeEnv) {
  const event = await verifyWebhook(req, env);
  // Evento do modo errado (teste em produção ou real em teste) nunca mexe em acesso.
  if (event.livemode !== (env === "live")) return;
  // A conta Stripe é compartilhada com outros projetos: ignora o que não é deste app.
  if (!isAppStripeObject(event.data.object)) return;
  const { sendAppEmail } = await import("@/lib/emails.server");
  const db = getSupabase() as unknown as Parameters<typeof sendAppEmail>[0]["supabase"];
  switch (event.type) {
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      await upsertFromSubscription(event.data.object, env, event.type);
      break;
    case "checkout.session.completed": {
      const session: any = event.data.object;
      // Boleto/Pix sessions stay "unpaid" until settlement (async event below).
      if (session.payment_status !== "unpaid") await grantAnnual(session, env);
      break;
    }
    case "checkout.session.async_payment_succeeded":
      await grantAnnual(event.data.object, env);
      break;
    case "checkout.session.async_payment_failed": {
      const session: any = event.data.object;
      await trackServerEvent(getSupabase(), session.metadata?.userId ?? null,
        "payment_failed", "subscription", "premium", { cycle: "annual", environment: env });
      break;
    }
    case "invoice.payment_failed": {
      const inv: any = event.data.object;
      const userId = inv.subscription_details?.metadata?.userId ?? null;
      await trackServerEvent(getSupabase(), userId,
        "payment_failed", "subscription", null, {
          amount_due: inv.amount_due ?? null, environment: env, invoice_id: inv.id ?? null,
        });
      if (userId) {
        await sendAppEmail({
          templateName: "payment-failed",
          userId,
          supabase: db,
          idempotencyKey: `pay_failed_${inv.id}`,
          templateData: { planName: inv.lines?.data?.[0]?.price?.lookup_key ?? null },
        });
      }
      break;
    }
    case "invoice.paid": {
      const inv: any = event.data.object;
      const userId = inv.subscription_details?.metadata?.userId ?? null;
      await trackServerEvent(getSupabase(), userId,
        "payment_succeeded", "subscription", null, {
          amount_paid: inv.amount_paid ?? null, environment: env, invoice_id: inv.id ?? null,
        });
      // Only recurring cycles get a renewal email; the first invoice is covered
      // by the "subscription activated" email.
      if (userId && inv.billing_reason === "subscription_cycle") {
        const nextPeriodEnd = inv.lines?.data?.[0]?.period?.end;
        await sendAppEmail({
          templateName: "subscription-renewed",
          userId,
          supabase: db,
          idempotencyKey: `sub_renewed_${inv.id}`,
          templateData: {
            planName: planCodeFromPrice(inv.lines?.data?.[0]?.price?.lookup_key ?? null),
            renewalDate: nextPeriodEnd ? new Date(nextPeriodEnd * 1000).toISOString() : null,
          },
        });
      }
      break;
    }
    default:
      console.log("Unhandled event", event.type);
  }
}

export const Route = createFileRoute("/api/public/payments/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        // O ambiente é decidido só pelo servidor (PAYMENTS_ENVIRONMENT), nunca pela URL.
        const env = serverPaymentsEnv();
        try {
          await handleWebhook(request, env);
          return Response.json({ received: true });
        } catch (e) {
          console.error("Webhook error", e);
          return new Response("Webhook error", { status: 400 });
        }
      },
    },
  },
});
