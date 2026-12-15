import { toMinute, toTime } from "@/modules/calendar/time";

export const WEEKDAYS = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
  "Domingo",
];
export type Shift = { start: string; end: string };
export type WeekDraft = Shift[][];
type Weekly = { weekday: number; start_minute: number; end_minute: number };

/** Editable draft: seven days, each with its shifts (none = day off). */
export const toDraft = (week: Weekly[]): WeekDraft =>
  WEEKDAYS.map((_, index) =>
    week
      .filter((i) => i.weekday === index + 1)
      .map((i) => ({
        start: toTime(i.start_minute),
        end: toTime(i.end_minute),
      })),
  );

/** Validates times in order and without overlaps; returns the first problem. */
export function parseShifts(
  shifts: Shift[],
): { start_minute: number; end_minute: number }[] | null {
  const result = shifts.map((s) => ({
    start_minute: toMinute(s.start),
    end_minute: toMinute(s.end, true),
  }));
  let previous = -1;
  const valid: { start_minute: number; end_minute: number }[] = [];
  for (const { start_minute, end_minute } of result) {
    if (start_minute === null || end_minute === null) return null;
    if (start_minute >= end_minute || start_minute < previous) return null;
    previous = end_minute;
    valid.push({ start_minute, end_minute });
  }
  return valid;
}
export function fromDraft(
  draft: WeekDraft,
): { intervals: Weekly[] } | { error: string } {
  const intervals: Weekly[] = [];
  for (const [index, shifts] of draft.entries()) {
    const parsed = parseShifts(shifts);
    if (!parsed)
      return {
        error: `Revisá el ${WEEKDAYS[index].toLowerCase()}: la hora de fin tiene que ser posterior a la de inicio y los turnos no se pueden pisar.`,
      };
    intervals.push(...parsed.map((i) => ({ weekday: index + 1, ...i })));
  }
  return { intervals };
}
