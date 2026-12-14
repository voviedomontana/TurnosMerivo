import type { ServicePricing } from "@/modules/services/promotions";

export function ServicePrice({
  price,
  pricing,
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
  const active = pricing?.promotion_state === "active";
  return (
    <div className="service-price" aria-label="Precio del servicio">
      {active && (
        <span>
          <s>{money(pricing.regular_price_cents)}</s> · Promoción{" "}
        </span>
      )}
      <strong>{money(pricing?.price_cents ?? price)}</strong>
      {!compact && active && (
        <p className="field-hint">Conservás el precio reservado.</p>
      )}
    </div>
  );
}
