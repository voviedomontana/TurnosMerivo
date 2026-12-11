import { z } from "zod";

export const pricingSchema = z.object({
  price_cents: z.number().int().nonnegative(),
  regular_price_cents: z.number().int().nonnegative(),
  promotion_price_cents: z.number().int().nonnegative().nullable(),
  promotion_starts_at: z.iso.datetime({ offset: true }).nullable(),
  promotion_ends_at: z.iso.datetime({ offset: true }).nullable(),
  promotion_state: z.enum([
    "none",
    "scheduled",
    "active",
    "expired",
    "override",
  ]),
  valid_until: z.iso.datetime({ offset: true }).nullable(),
  evaluated_at: z.iso.datetime({ offset: true }),
});
export type ServicePricing = z.infer<typeof pricingSchema>;

function localParts(date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const part = (name: string) => parts.find((p) => p.type === name)!.value;
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}:${part("second")}`;
}
export function promotionInputValue(
  instant: string | null | undefined,
  timezone: string,
): string {
  return instant ? localParts(new Date(instant), timezone).slice(0, 16) : "";
}
export function localPromotionInstant(local: string, timezone: string): string {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local))
    throw Error("PROMOTION_TIME");
  const nominal = new Date(`${local}:00Z`);
  if (
    !Number.isFinite(nominal.getTime()) ||
    nominal.toISOString().slice(0, 16) !== local
  )
    throw Error("PROMOTION_TIME");
  // Collect real offsets around the date, then round-trip each candidate. This
  // rejects DST gaps and picks the first occurrence of a repeated local time.
  const candidates = new Set<number>();
  for (let hour = -36; hour <= 36; hour++) {
    const sample = nominal.getTime() + hour * 3600000;
    const offset =
      Date.parse(`${localParts(new Date(sample), timezone)}Z`) - sample;
    const candidate = nominal.getTime() - offset;
    if (localParts(new Date(candidate), timezone) === `${local}:00`)
      candidates.add(candidate);
  }
  if (!candidates.size) throw Error("PROMOTION_TIME");
  return new Date(Math.min(...candidates)).toISOString();
}
