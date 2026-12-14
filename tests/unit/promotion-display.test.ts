import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ServicePrice } from "@/components/catalog/service-price";
import { PublicPromotion } from "@/components/public-booking/promotion";
import type { PublicCatalog } from "@/modules/businesses/public-catalog";
import type { ServicePricing } from "@/modules/services/promotions";

function pricing(state: ServicePricing["promotion_state"]): ServicePricing {
  return {
    price_cents: state === "active" ? 2250000 : 2500000,
    regular_price_cents: 2500000,
    promotion_price_cents: 2250000,
    promotion_starts_at: "2034-07-23T12:34:56Z",
    promotion_ends_at: "2034-07-24T23:45:00Z",
    promotion_state: state,
    valid_until: "2034-07-24T23:45:00Z",
    evaluated_at: "2034-07-23T13:00:00Z",
  };
}

function catalog(state: ServicePricing["promotion_state"]): PublicCatalog {
  return {
    business: {
      id: "90000000-0000-4000-8000-000000000001",
      slug: "display-fixture",
      name: "Display fixture",
      timezone: "America/Argentina/Buenos_Aires",
      phone: null,
      address_line: null,
      city: null,
      region: null,
      country: "AR",
      logo_path: null,
      locale: "es-AR",
      currency: "ARS",
    },
    professionals: [
      {
        id: "90000000-0000-4000-8000-000000000002",
        display_name: "Synthetic professional",
        bio: null,
        services: [
          {
            id: "90000000-0000-4000-8000-000000000003",
            name: "Synthetic cut",
            description: null,
            category: null,
            price_cents: pricing(state).price_cents,
            pricing: pricing(state),
            currency: "ARS",
            duration_minutes: 45,
          },
        ],
      },
    ],
  };
}

const inactive = ["none", "scheduled", "expired", "override"] as const;
const timelineCopy =
  /vencida|programada|habitual vigente|Confirmá antes|hasta el|2034|23:45/i;

describe("promotion display", () => {
  it.each(inactive)("shows just the effective price for %s", (state) => {
    const html = renderToStaticMarkup(
      createElement(ServicePrice, {
        price: 2500000,
        pricing: pricing(state),
        timezone: "America/Argentina/Buenos_Aires",
      }),
    );
    expect(html).toContain("25.000,00");
    expect(html).not.toMatch(/promoción/i);
    expect(html).not.toMatch(timelineCopy);
    expect(html).not.toContain("<s>");
  });

  it.each([false, true])(
    "keeps active prices and promotion label without a deadline (compact=%s)",
    (compact) => {
      const html = renderToStaticMarkup(
        createElement(ServicePrice, {
          price: 2250000,
          pricing: pricing("active"),
          timezone: "America/Argentina/Buenos_Aires",
          compact,
        }),
      );
      expect(html).toContain("Promoción");
      expect(html).toContain("22.500,00");
      expect(html).toMatch(/<s>[^<]*25\.000,00<\/s>/);
      expect(html).not.toMatch(timelineCopy);
    },
  );

  it("preserves legacy prices without promotion metadata", () => {
    const html = renderToStaticMarkup(
      createElement(ServicePrice, {
        price: 2500000,
        timezone: "America/Argentina/Buenos_Aires",
      }),
    );
    expect(html).toContain("25.000,00");
    expect(html).not.toMatch(/promoción/i);
  });

  it.each(inactive)("does not advertise an inactive %s campaign", (state) => {
    expect(
      renderToStaticMarkup(
        createElement(PublicPromotion, { catalog: catalog(state) }),
      ),
    ).toBe("");
  });

  it("advertises active discounts without an expiration date", () => {
    const html = renderToStaticMarkup(
      createElement(PublicPromotion, { catalog: catalog("active") }),
    );
    expect(html).toContain("Promoción vigente");
    expect(html).toContain("Synthetic cut");
    expect(html).toContain("22.500,00");
    expect(html).toContain("25.000,00");
    expect(html).not.toMatch(timelineCopy);
    expect(html).not.toContain("promo-until");
  });
});
