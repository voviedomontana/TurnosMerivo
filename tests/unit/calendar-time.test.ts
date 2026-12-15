import { describe, expect, it } from "vitest";
import {
  addDays,
  closedIntervals,
  firstFree,
  isDate,
  toMinute,
  toTime,
  visibleRange,
  weekStart,
} from "@/modules/calendar/time";
import { fromDraft, parseShifts, toDraft } from "@/modules/hours/week";
import { suggestSlug } from "@/modules/platform/schemas";
import { generatePassword } from "@/modules/platform/password";

const open = [
  { start_minute: 540, end_minute: 780 },
  { start_minute: 840, end_minute: 1080 },
];
describe("calendar dates and times", () => {
  it("moves across months and starts weeks on Monday", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(weekStart("2026-12-20")).toBe("2026-12-14");
    expect(weekStart("2026-12-14")).toBe("2026-12-14");
  });
  it.each(["2026-02-30", "hoy", "", undefined, ["2026-01-01"]])(
    "rejects %j as a date",
    (value) => expect(isDate(value)).toBe(false),
  );
  it("converts times both ways, with midnight as end of day", () => {
    expect(toMinute("09:15")).toBe(555);
    expect(toTime(555)).toBe("09:15");
    expect(toMinute("00:00", true)).toBe(1440);
    expect(toTime(1440)).toBe("00:00");
    expect(toMinute("24:10")).toBeNull();
  });
  it("shades exactly what is outside working hours", () => {
    const range = visibleRange(open);
    expect(range).toEqual({ start_minute: 480, end_minute: 1140 });
    expect(closedIntervals(open, range)).toEqual([
      { start_minute: 480, end_minute: 540 },
      { start_minute: 780, end_minute: 840 },
      { start_minute: 1080, end_minute: 1140 },
    ]);
    expect(closedIntervals([], range)).toEqual([range]);
  });
  it("finds the first free slot around appointments and breaks", () => {
    expect(firstFree(open, [], 30)).toBe(540);
    expect(firstFree(open, [], 30, 551)).toBe(555);
    const morning = [{ start_minute: 540, end_minute: 770 }];
    expect(firstFree(open, morning, 30)).toBe(840);
    expect(
      firstFree(open, [{ start_minute: 0, end_minute: 1440 }], 30),
    ).toBeNull();
  });
});
describe("weekly hours editor", () => {
  it("round-trips a week with a break", () => {
    const week = open.map((i) => ({ weekday: 2, ...i }));
    expect(fromDraft(toDraft(week))).toEqual({ intervals: week });
  });
  it("rejects inverted and overlapping shifts", () => {
    expect(parseShifts([{ start: "18:00", end: "09:00" }])).toBeNull();
    expect(
      parseShifts([
        { start: "09:00", end: "14:00" },
        { start: "13:00", end: "18:00" },
      ]),
    ).toBeNull();
    const draft = toDraft([]);
    draft[2] = [{ start: "10:00", end: "10:00" }];
    expect(fromDraft(draft)).toHaveProperty(
      "error",
      expect.stringContaining("miércoles"),
    );
  });
});
describe("console helpers", () => {
  it("suggests a web address from the name", () => {
    expect(suggestSlug("  Barbería Don José ")).toBe("barberia-don-jose");
    expect(suggestSlug("a".repeat(39) + " b")).toBe("a".repeat(39));
  });
  it("generates distinct passwords that satisfy the login rules", () => {
    const passwords = new Set(Array.from({ length: 50 }, generatePassword));
    expect(passwords.size).toBe(50);
    for (const value of passwords)
      expect(value).toMatch(/^([a-z]{4}-){2}[2-9]{4}$/);
  });
});
