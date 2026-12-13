import { describe, expect, it } from "vitest";
import {
  addDays,
  dayParts,
  groupSlots,
  todayIn,
} from "@/components/public-booking/reserve-helpers";

describe("public booking presentation helpers", () => {
  it("resolves today in the business timezone, not the browser zone", () => {
    const lateUtc = new Date("2026-12-14T01:30:00Z");
    expect(todayIn("America/Argentina/Buenos_Aires", lateUtc)).toBe(
      "2026-12-13",
    );
    expect(todayIn("UTC", lateUtc)).toBe("2026-12-14");
  });
  it("adds calendar days across month and year boundaries", () => {
    expect(addDays("2026-12-29", 7)).toBe("2027-01-05");
    expect(addDays("2026-12-13", -7)).toBe("2026-12-06");
    expect(addDays("invalid", 1)).toBe("invalid");
  });
  it("labels calendar dates without shifting them", () => {
    const parts = dayParts("2026-12-13");
    expect(parts.day).toBe("13");
    expect(parts.long.toLowerCase()).toContain("domingo");
    expect(parts.long.toLowerCase()).toContain("diciembre");
    expect(dayParts("").long).toBe("");
  });
  it("groups slots by part of day and keeps their order", () => {
    const groups = groupSlots([
      { label: "11:00" },
      { label: "12:45" },
      { label: "13:00" },
      { label: "19:30" },
    ]);
    expect(groups.map((g) => g.label)).toEqual(["Mañana", "Tarde", "Noche"]);
    expect(groups[0].slots.map((s) => s.label)).toEqual(["11:00", "12:45"]);
    expect(groupSlots([])).toEqual([]);
  });
});
