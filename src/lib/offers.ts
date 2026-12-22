/**
 * Premium billing options and the Black November annual promotion.
 * The server decides the annual price from the date — never trust the client.
 */
export type BillingCycle = "monthly" | "annual";

/** Promo ends 01/12/2026 00:00 in São Paulo (UTC-3). */
export const BLACK_NOVEMBER_END = new Date("2026-12-01T03:00:00Z");

export const MONTHLY = { priceId: "premium_monthly", totalCents: 4990 };
export const ANNUAL_REGULAR = { priceId: "premium_annual", totalCents: 29880, monthlyCents: 2490 };
export const ANNUAL_PROMO = { priceId: "premium_annual_black_november", totalCents: 23880, monthlyCents: 1990 };

export function isBlackNovember(now: Date = new Date()): boolean {
  return now.getTime() < BLACK_NOVEMBER_END.getTime();
}

export function getAnnualOffer(now: Date = new Date()) {
  const promo = isBlackNovember(now);
  return { ...(promo ? ANNUAL_PROMO : ANNUAL_REGULAR), promo, regular: ANNUAL_REGULAR };
}

export function priceIdForCycle(cycle: BillingCycle, now: Date = new Date()): string {
  return cycle === "monthly" ? MONTHLY.priceId : getAnnualOffer(now).priceId;
}

export function brl(cents: number): string {
  return `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;
}

export const BLACK_NOVEMBER_COPY =
  "Black November: menos de R$ 0,70 por dia para ter calma no bolso a qualquer hora. Preço exclusivo só até 30 de novembro — depois volta para R$ 24,90/mês.";
