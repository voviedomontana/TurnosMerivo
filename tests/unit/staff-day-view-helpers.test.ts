import { describe, expect, it } from "vitest";
import {
  countByDate,
  listingDates,
  localDateOf,
  nextItem,
  nowMarkerIndex,
  shortDay,
} from "@/components/appointments/day-view-helpers";

const tz = "America/Argentina/Buenos_Aires";
const items = [
  { id: "a", starts_at: "2026-12-15T13:00:00Z", open: true },
  { id: "b", starts_at: "2026-12-15T15:00:00Z", open: false },
  { id: "c", starts_at: "2026-12-15T17:00:00Z", open: true },
];

describe("staff day view helpers", () => {
  it("resolves local dates and listing ranges", () => {
    expect(localDateOf("2026-12-16T02:30:00Z", tz)).toBe("2026-12-15");
    expect(listingDates("2026-12-30", 3)).toEqual([
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
    ]);
  });
  it("places the now marker only on today's single-day listing", () => {
    const now = "2026-12-15T14:00:00Z";
    expect(nowMarkerIndex(items, now, "2026-12-15", 1, tz)).toBe(1);
    expect(nowMarkerIndex(items, now, "2026-12-15", 7, tz)).toBeNull();
    expect(nowMarkerIndex(items, now, "2026-12-16", 1, tz)).toBeNull();
    expect(
      nowMarkerIndex(items, "2026-12-15T22:00:00Z", "2026-12-15", 1, tz),
    ).toBe(3);
  });
  it("finds the next open item with an optional grace period", () => {
    const open = (i: (typeof items)[number]) => i.open;
    expect(nextItem(items, "2026-12-15T14:00:00Z", open)?.id).toBe("c");
    expect(nextItem(items, "2026-12-15T13:20:00Z", open, 30)?.id).toBe("a");
    expect(nextItem(items, "2026-12-15T18:00:00Z", open)).toBeNull();
  });
  it("counts items per local date", () => {
    expect(
      countByDate(items, ["2026-12-15", "2026-12-16"], tz, (i) => i.open),
    ).toEqual([
      { date: "2026-12-15", count: 2 },
      { date: "2026-12-16", count: 0 },
    ]);
    expect(shortDay("2026-12-15")).toEqual({ weekday: "mar", day: "15" });
  });
});
