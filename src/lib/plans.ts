/**
 * Single source of truth for plan tiers and feature permissions.
 * Never compare plan strings directly anywhere else — use these helpers.
 */

export type PlanCode = "free" | "premium";

export const PLAN_ORDER: PlanCode[] = ["free", "premium"];

export const PLAN_LABELS: Record<PlanCode, string> = {
  free: "Free",
  premium: "Premium",
};

/** Monthly price in cents (BRL). */
export const PLAN_PRICE_CENTS: Record<PlanCode, number> = {
  free: 0,
  premium: 4990,
};

/** Stripe price lookup keys (human readable ids). */
export const PLAN_PRICE_ID: Record<Exclude<PlanCode, "free">, string> = {
  premium: "premium_monthly",
};

export function formatPlanPrice(plan: PlanCode): string {
  const cents = PLAN_PRICE_CENTS[plan];
  if (!cents) return "Gratuito";
  return `R$ ${(cents / 100).toFixed(2).replace(".", ",")}/mês`;
}

/** Maps legacy / unknown codes onto the current tiers. */
export function normalizePlan(code?: string | null): PlanCode {
  const value = (code ?? "").toLowerCase();
  // "plus" is a retired tier: legacy subscribers keep full access as Premium.
  if (value === "premium" || value === "pro" || value === "plus") return "premium";
  return "free";
}

export function planRank(code?: string | null): number {
  return PLAN_ORDER.indexOf(normalizePlan(code));
}

/** True when `current` satisfies the `required` minimum tier. */
export function hasPlan(current?: string | null, required?: string | null): boolean {
  return planRank(current) >= planRank(required);
}

/** Feature registry: feature -> minimum plan required. */
export const FEATURES = {
  voiceAssistant: "premium",
  unlimitedActivities: "premium",
  premiumActivities: "premium",
} as const satisfies Record<string, PlanCode>;

export type FeatureKey = keyof typeof FEATURES;

export function canUseFeature(plan: string | null | undefined, feature: FeatureKey): boolean {
  return hasPlan(plan, FEATURES[feature]);
}

/**
 * Server helper — reads the user's active plan.
 * `supabase` is any Supabase client already scoped to the user.
 */
export async function getUserPlan(supabase: any, userId: string): Promise<PlanCode> {
  const { data } = await supabase
    .from("subscriptions")
    .select("plan_code,status,price_id,current_period_end,environment")
    .eq("user_id", userId)
    .maybeSingle();
  const status = (data?.status as string | undefined) ?? "inactive";
  if (!data || (status !== "active" && status !== "trialing")) return "free";
  // Assinatura criada em outro ambiente de pagamento (ex.: teste em produção) não libera acesso.
  const serverEnv = typeof process !== "undefined" ? process.env?.PAYMENTS_ENVIRONMENT : undefined;
  if (serverEnv && data.environment && data.environment !== serverEnv) return "free";
  // Annual access is a one-off payment: it expires at current_period_end.
  if (
    String(data.price_id ?? "").startsWith("premium_annual") &&
    data.current_period_end &&
    new Date(data.current_period_end as string).getTime() < Date.now()
  ) return "free";
  return normalizePlan(data.plan_code as string);
}

export const PLAN_BENEFITS: Record<PlanCode, string[]> = {
  free: [
    "Botão do Agora com 1 atividade por dia",
    "Atividades de pausa gratuitas",
    "Mensagens de acolhimento personalizadas",
  ],
  premium: [
    "Atividades ilimitadas, sem limite diário",
    "Todas as categorias de atividades",
    "Diário e Progressão",
    "Assistente de Voz com IA",
    "Conversas guiadas e recursos inteligentes",
    "Todas as futuras funcionalidades Premium",
  ],
};
