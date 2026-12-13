// Pure presentation helpers for the business report.

/** Share of scheduled minutes that were booked; null when nothing was scheduled. */
export function occupancy(booked: number, available: number) {
  if (available <= 0) return null;
  return Math.round((booked / available) * 100);
}

export function durationLabel(total: number) {
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

/** Adds whole days to a YYYY-MM-DD date without involving time zones. */
export function addDays(date: string, days: number) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** Inclusive last local date of a period. */
export function periodEnd(from: string, days: number) {
  return addDays(from, days - 1);
}

export function moneyLabel(cents: number) {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(cents / 100);
}
