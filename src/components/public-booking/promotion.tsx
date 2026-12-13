import type { PublicCatalog } from "@/modules/businesses/public-catalog";

// Shown only while the catalog itself reports an active promotion: the copy is
// derived from real prices and end times, never from campaign material.
export function PublicPromotion({ catalog }: { catalog: PublicCatalog }) {
  const timezone = catalog.business.timezone;
  const seen = new Set<string>();
  const items = catalog.professionals.flatMap((p) =>
    p.services.flatMap((s) => {
      const pricing = s.pricing;
      if (pricing?.promotion_state !== "active" || seen.has(s.id)) return [];
      seen.add(s.id);
      return [{ id: s.id, name: s.name, pricing }];
    }),
  );
  if (!items.length) return null;
  const money = (cents: number) =>
    new Intl.NumberFormat("es-AR", {
      style: "currency",
      currency: "ARS",
    }).format(cents / 100);
  const ends = items
    .map((i) => i.pricing.promotion_ends_at)
    .filter((v): v is string => Boolean(v))
    .sort()[0];
  const until =
    ends &&
    new Intl.DateTimeFormat("es-AR", {
      timeZone: timezone,
      dateStyle: "full",
      timeStyle: "short",
      hourCycle: "h23",
    }).format(new Date(ends));
  return (
    <section className="promo-panel" aria-labelledby="promo-title">
      <p className="promo-kicker">Promoción vigente</p>
      <h2 id="promo-title">Precios especiales al confirmar online</h2>
      <ul>
        {items.map((i) => (
          <li key={i.id}>
            <span>{i.name}</span>
            <span>
              <s>{money(i.pricing.regular_price_cents)}</s>{" "}
              <strong>{money(i.pricing.price_cents)}</strong>
            </span>
          </li>
        ))}
      </ul>
      {until && (
        <p className="promo-until">
          Válido para reservas confirmadas hasta el {until} ({timezone}).
        </p>
      )}
    </section>
  );
}
