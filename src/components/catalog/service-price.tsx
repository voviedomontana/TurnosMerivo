import type { ServicePricing } from "@/modules/services/promotions";

export function ServicePrice({
  price,
  pricing,
  timezone,
}: {
  price: number;
  pricing?: ServicePricing;
  timezone: string;
}) {
  const money = (cents: number) =>
    new Intl.NumberFormat("es-AR", {
      style: "currency",
      currency: "ARS",
    }).format(cents / 100);
  const date = (value: string) =>
    new Intl.DateTimeFormat("es-AR", {
      timeZone: timezone,
      dateStyle: "short",
      timeStyle: "short",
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
      {pricing?.promotion_state === "scheduled" && (
        <p className="field-hint">
          Promoción programada: {money(pricing.promotion_price_cents!)} ·{" "}
          {date(pricing.promotion_starts_at!)} a{" "}
          {date(pricing.promotion_ends_at!)} ({timezone}). Aplica al confirmar.
        </p>
      )}
      {active && (
        <p className="field-hint">
          Confirmá antes del {date(pricing.promotion_ends_at!)} ({timezone}).
          Conservás el precio reservado.
        </p>
      )}
      {pricing?.promotion_state === "expired" && (
        <p className="field-hint">
          Promoción vencida. Precio habitual vigente.
        </p>
      )}
    </div>
  );
}
