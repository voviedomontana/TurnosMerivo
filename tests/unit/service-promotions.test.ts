import { describe, expect, it } from "vitest";
import { serviceInput } from "@/modules/services/schemas";
import {
  localPromotionInstant,
  promotionInputValue,
} from "@/modules/services/promotions";

const base = {
  name: "Synthetic service",
  price_cents: 2500000,
  duration_minutes: 45,
};
const promo = {
  promotion_price_cents: 2250000,
  promotion_starts_at: "2026-12-13T15:00:00Z",
  promotion_ends_at: "2026-12-13T23:00:00Z",
};
describe("service promotion contract", () => {
  it("keeps omitted promotion fields absent for historical canonical intents", () => {
    const parsed = serviceInput.parse(base);
    expect(parsed).not.toHaveProperty("promotion_price_cents");
    expect(parsed).not.toHaveProperty("promotion_starts_at");
  });
  it("accepts a complete discounted window and an explicit removal", () => {
    expect(serviceInput.parse({ ...base, ...promo })).toMatchObject(promo);
    expect(
      serviceInput.parse({
        ...base,
        promotion_price_cents: null,
        promotion_starts_at: null,
        promotion_ends_at: null,
      }),
    ).toHaveProperty("promotion_price_cents", null);
  });
  it.each([
    { promotion_price_cents: 200 },
    { ...promo, promotion_ends_at: null },
    { ...promo, promotion_price_cents: 2500000 },
    { ...promo, promotion_price_cents: -1 },
    { ...promo, promotion_ends_at: promo.promotion_starts_at },
    { ...promo, promotion_starts_at: "2026-12-13T12:00" },
  ])("rejects incomplete or invalid promotion %#", (fields) => {
    expect(serviceInput.safeParse({ ...base, ...fields }).success).toBe(false);
  });
});
describe("business time, independent of browser timezone", () => {
  it("converts the approved Buenos Aires window", () => {
    expect(
      localPromotionInstant(
        "2026-12-13T12:00",
        "America/Argentina/Buenos_Aires",
      ),
    ).toBe("2026-12-13T15:00:00.000Z");
    expect(
      promotionInputValue(
        "2026-12-13T23:00:00Z",
        "America/Argentina/Buenos_Aires",
      ),
    ).toBe("2026-12-13T20:00");
  });
  it("rejects nonexistent local dates and DST gaps", () => {
    expect(() => localPromotionInstant("2026-02-30T12:00", "UTC")).toThrow();
    expect(() =>
      localPromotionInstant("2026-03-08T02:30", "America/New_York"),
    ).toThrow();
  });
  it("uses the first occurrence of an ambiguous hour like scheduling", () => {
    expect(localPromotionInstant("2026-11-01T01:30", "America/New_York")).toBe(
      "2026-11-01T05:30:00.000Z",
    );
  });
});
