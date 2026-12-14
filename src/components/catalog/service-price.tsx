import type { ServicePricing } from "@/modules/services/promotions";

export function ServicePrice({
  price,
  pricing,
  timezone,
  compact = false,
}: {
  price: number;
  pricing?: ServicePricing;
  timezone: string;
  /** Omits promotion explanations where a fuller price is shown nearby. */
  compact?: boolean;
}) {
  const money = (cents: number) =>
    new Intl.NumberFormat("es-AR", {
      style: "currency",
      currency: "ARS",
    }).format(cents / 100);
  const date = (value: string) =>
    new Intl.DateTimeFormat("es-AR", {
      timeZone: timezone,
      dateStyle: "medium",
      timeStyle: "short",
      hourCycle: "h23",
    }).format(new Date(value));
  const active = pricing?.promotion_state === "active";
  return (
    <div className="service-price" aria-label="Precio del servicio">
      {active && (
        <span>
          <s>{money(pricing.regular_price_cents)}</s> · Promoción{" "}
        </span>
      )}
      <strong>{money(pricing?.price_cents ?? price)}</strong>
      {!compact && active && pricing.promotion_ends_at && (
        <p className="field-hint">
          Disponible hasta el {date(pricing.promotion_ends_at)} (hora del
          local).
        </p>
      )}
    </div>
  );
}
