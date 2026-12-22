import { describe, it, expect } from "vitest";
import { getAnnualOffer, priceIdForCycle } from "./offers";
import { normalizePlan } from "./plans";

describe("ofertas Premium", () => {
  it("anual custa R$ 238,80 durante a Black November", () => {
    expect(getAnnualOffer(new Date("2026-11-30T23:59:00-03:00")).totalCents).toBe(23880);
  });
  it("anual volta para R$ 298,80 em 01/12/2026 00:00", () => {
    expect(getAnnualOffer(new Date("2026-12-01T00:00:00-03:00")).totalCents).toBe(29880);
  });
  it("mensal usa o preço de R$ 49,90", () => {
    expect(priceIdForCycle("monthly")).toBe("premium_monthly");
  });
  it("assinantes Plus antigos viram Premium", () => {
    expect(normalizePlan("plus")).toBe("premium");
  });
});
