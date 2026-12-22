import Stripe from "stripe";

const getEnv = (key: string): string => {
  const value = process.env[key];
  if (!value) throw new Error(`${key} is not configured`);
  return value;
};

export type StripeEnv = "sandbox" | "live";

/**
 * Ambiente de pagamento definido SÓ pelo servidor (variável PAYMENTS_ENVIRONMENT).
 * O navegador nunca escolhe entre teste e real: isso impediria liberar o Premium com cartão de teste.
 */
export function serverPaymentsEnv(): StripeEnv {
  const value = process.env.PAYMENTS_ENVIRONMENT;
  if (value === "live" || value === "sandbox") return value;
  throw new Error("PAYMENTS_ENVIRONMENT não configurado (use 'live' ou 'sandbox').");
}

/** Marca usada em todos os pagamentos deste app (a conta Stripe é compartilhada com outros projetos). */
export const STRIPE_APP_TAG = "botaodoagora";

/** Preços deste app (lookup keys). Eventos de outros preços são ignorados pelo webhook. */
export const APP_PRICE_LOOKUP_KEYS = [
  "premium_monthly",
  "premium_annual",
  "premium_annual_black_november",
  "plus_monthly",
];

/**
 * Cliente da Stripe ligado direto à sua conta (sem gateway da Lovable).
 * A chave (STRIPE_SECRET_KEY) precisa ser do mesmo ambiente de PAYMENTS_ENVIRONMENT.
 */
export function createStripeClient(env: StripeEnv): Stripe {
  const key = getEnv("STRIPE_SECRET_KEY");
  const expected = env === "live" ? /^(sk|rk)_live_/ : /^(sk|rk)_test_/;
  if (!expected.test(key)) {
    throw new Error(`STRIPE_SECRET_KEY não é do ambiente ${env}.`);
  }
  return new Stripe(key, {
    apiVersion: "2026-03-25.dahlia",
    httpClient: Stripe.createFetchHttpClient(),
  });
}

export function getStripeErrorMessage(error: unknown): string {
  if (error && typeof error === "object") {
    const e = error as any;
    const message = e.raw?.message ?? e.message;
    if (message) return message;
  }
  return "Stripe request failed";
}

export async function verifyWebhook(
  req: Request,
  env: StripeEnv,
): Promise<{ type: string; livemode: boolean; data: { object: any } }> {
  const signature = req.headers.get("stripe-signature");
  const body = await req.text();
  void env;
  const secret = getEnv("STRIPE_WEBHOOK_SECRET");
  if (!signature || !body) throw new Error("Missing signature or body");

  let timestamp: string | undefined;
  const v1Signatures: string[] = [];
  for (const part of signature.split(",")) {
    const [k, v] = part.split("=", 2);
    if (k === "t") timestamp = v;
    if (k === "v1") v1Signatures.push(v);
  }
  if (!timestamp || v1Signatures.length === 0) throw new Error("Invalid signature format");
  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (age > 300) throw new Error("Webhook timestamp too old");

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signed = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${timestamp}.${body}`),
  );
  const expected = Buffer.from(new Uint8Array(signed)).toString("hex");
  if (!v1Signatures.includes(expected)) throw new Error("Invalid webhook signature");
  return JSON.parse(body);
}

/**
 * A conta Stripe também atende outros projetos: só tratamos eventos deste app.
 * Critério: marca `app` nos metadados ou um preço deste app.
 */
export function isAppStripeObject(obj: any): boolean {
  const tags = [
    obj?.metadata?.app,
    obj?.subscription_details?.metadata?.app,
    obj?.parent?.subscription_details?.metadata?.app,
  ];
  if (tags.includes(STRIPE_APP_TAG)) return true;
  const keys: (string | null | undefined)[] = [
    ...(obj?.items?.data ?? []).map((i: any) => i?.price?.lookup_key),
    ...(obj?.lines?.data ?? []).map((l: any) => l?.price?.lookup_key ?? l?.pricing?.price_details?.price),
    obj?.metadata?.priceId,
  ];
  return keys.some((k) => !!k && APP_PRICE_LOOKUP_KEYS.includes(k));
}
