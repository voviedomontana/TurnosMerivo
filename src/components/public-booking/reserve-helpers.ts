// Presentation helpers for the public booking flow. Dates are calendar strings
// (YYYY-MM-DD) in the business timezone; the server stays the source of truth.
export type BookingStep = 1 | 2 | 3 | 4;

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function todayIn(timezone: string, now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function addDays(date: string, days: number): string {
  if (!DATE.test(date)) return date;
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function dayParts(date: string): {
  weekday: string;
  day: string;
  short: string;
  long: string;
} {
  if (!DATE.test(date)) return { weekday: "", day: "", short: "", long: "" };
  const [y, m, d] = date.split("-").map(Number);
  const value = new Date(Date.UTC(y, m - 1, d));
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("es-AR", { timeZone: "UTC", ...options }).format(
      value,
    );
  const long = format({ weekday: "long", day: "numeric", month: "long" });
  return {
    weekday: format({ weekday: "short" }).replace(".", ""),
    day: String(d),
    short: format({ day: "numeric", month: "short" }).replace(".", ""),
    long: long.charAt(0).toUpperCase() + long.slice(1),
  };
}

const GROUPS = [
  { label: "Mañana", until: 13 * 60 },
  { label: "Tarde", until: 17 * 60 },
  { label: "Noche", until: 24 * 60 },
];

export function groupSlots<T extends { label: string }>(
  slots: T[],
): { label: string; slots: T[] }[] {
  const minutes = (label: string) => {
    const match = /^(\d{1,2}):(\d{2})/.exec(label);
    return match ? Number(match[1]) * 60 + Number(match[2]) : 0;
  };
  let from = 0;
  return GROUPS.map((g) => {
    const group = slots.filter((s) => {
      const value = minutes(s.label);
      return value >= from && value < g.until;
    });
    from = g.until;
    return { label: g.label, slots: group };
  }).filter((g) => g.slots.length > 0);
}
