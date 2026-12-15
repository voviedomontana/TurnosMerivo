// Pure date helpers shared by the calendar and hours screens. Dates are the
// business's local YYYY-MM-DD and times are minutes since its midnight.
export type Interval = { start_minute: number; end_minute: number };

export function addDays(date: string, days: number): string {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}
export const dateRange = (from: string, days: number) =>
  Array.from({ length: days }, (_, index) => addDays(from, index));

/** ISO weekday: Monday 1 … Sunday 7. */
export const isoWeekday = (date: string) =>
  new Date(`${date}T12:00:00Z`).getUTCDay() || 7;
export const weekStart = (date: string) => addDays(date, 1 - isoWeekday(date));

export function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const parsed = new Date(`${value}T12:00:00Z`);
  return (
    Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

export const toTime = (minute: number) =>
  `${String(Math.floor(minute / 60) % 24).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;

/** "HH:MM" to minutes. As an end time, 00:00 means the end of the day. */
export function toMinute(value: string, end = false): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) return null;
  const minute = Number(match[1]) * 60 + Number(match[2]);
  return end && minute === 0 ? 1440 : minute;
}
export const intervalsLabel = (intervals: Interval[]) =>
  intervals.length
    ? intervals
        .map((i) => `${toTime(i.start_minute)} a ${toTime(i.end_minute)}`)
        .join(" y ")
    : "No trabaja";

const format = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("es-AR", { timeZone: "UTC", ...options }).format(
    new Date(`${date}T12:00:00Z`),
  );
export const longDay = (date: string) =>
  format(date, { weekday: "long", day: "numeric", month: "long" });
export const shortDay = (date: string) => ({
  weekday: format(date, { weekday: "short" }).replace(".", ""),
  day: String(Number(date.slice(8))),
});
export const money = (cents: number) =>
  new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: cents % 100 ? 2 : 0,
  }).format(cents / 100);

/** Hour range that shows every working hour and appointment, with margin. */
export function visibleRange(intervals: Interval[]): Interval {
  if (!intervals.length) return { start_minute: 540, end_minute: 1200 };
  const start = Math.min(...intervals.map((i) => i.start_minute));
  const end = Math.max(...intervals.map((i) => i.end_minute));
  return {
    start_minute: Math.max(0, Math.floor(start / 60) * 60 - 60),
    end_minute: Math.min(1440, Math.ceil(end / 60) * 60 + 60),
  };
}

/** Parts of the visible range where nobody works. */
export function closedIntervals(open: Interval[], range: Interval): Interval[] {
  const result: Interval[] = [];
  let cursor = range.start_minute;
  for (const interval of [...open].sort(
    (a, b) => a.start_minute - b.start_minute,
  )) {
    if (interval.start_minute > cursor)
      result.push({ start_minute: cursor, end_minute: interval.start_minute });
    cursor = Math.max(cursor, interval.end_minute);
  }
  if (cursor < range.end_minute)
    result.push({ start_minute: cursor, end_minute: range.end_minute });
  return result;
}

/** First free start for a duration, or null when the day is full. */
export function firstFree(
  open: Interval[],
  busy: Interval[],
  duration: number,
  from = 0,
  step = 15,
): number | null {
  for (const interval of open)
    for (
      let start =
        Math.ceil(Math.max(interval.start_minute, from) / step) * step;
      start + duration <= interval.end_minute;
      start += step
    )
      if (
        !busy.some(
          (b) => start < b.end_minute && b.start_minute < start + duration,
        )
      )
        return start;
  return null;
}
