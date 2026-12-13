// Presentation helpers for the staff day/week views. They only reorganize the
// rows the API already returned for the caller's permissions.

type Timed = { starts_at: string };

/** Calendar date (YYYY-MM-DD) of an instant in the business timezone. */
export function localDateOf(instant: string, timezone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(instant));
}

/** Dates covered by a listing that starts on `from` and spans `days`. */
export function listingDates(from: string, days: number): string[] {
  const [y, m, d] = from.split("-").map(Number);
  return Array.from({ length: days }, (_, i) =>
    new Date(Date.UTC(y, m - 1, d + i)).toISOString().slice(0, 10),
  );
}

/**
 * Position of the "now" marker in a single-day listing sorted by start, or
 * null when the listing is not today.
 */
export function nowMarkerIndex(
  items: Timed[],
  now: string,
  from: string,
  days: number,
  timezone: string,
): number | null {
  if (days !== 1 || localDateOf(now, timezone) !== from) return null;
  const at = Date.parse(now);
  const index = items.findIndex((item) => Date.parse(item.starts_at) > at);
  return index === -1 ? items.length : index;
}

/** First item of the listing starting at or after `now - graceMinutes`. */
export function nextItem<T extends Timed>(
  items: T[],
  now: string,
  isOpen: (item: T) => boolean,
  graceMinutes = 0,
): T | null {
  const limit = Date.parse(now) - graceMinutes * 60000;
  return (
    items.find((item) => isOpen(item) && Date.parse(item.starts_at) >= limit) ??
    null
  );
}

/** Count of items per listing date, for the week occupancy bars. */
export function countByDate<T extends Timed>(
  items: T[],
  dates: string[],
  timezone: string,
  include: (item: T) => boolean,
): { date: string; count: number }[] {
  const counts = new Map(dates.map((date) => [date, 0]));
  for (const item of items) {
    if (!include(item)) continue;
    const date = localDateOf(item.starts_at, timezone);
    if (counts.has(date)) counts.set(date, counts.get(date)! + 1);
  }
  return dates.map((date) => ({ date, count: counts.get(date)! }));
}

/** Short es-AR label for a listing date ("mar 15"). */
export function shortDay(date: string): { weekday: string; day: string } {
  const value = new Date(`${date}T12:00:00Z`);
  return {
    weekday: new Intl.DateTimeFormat("es-AR", {
      weekday: "short",
      timeZone: "UTC",
    })
      .format(value)
      .replace(".", ""),
    day: String(value.getUTCDate()),
  };
}
