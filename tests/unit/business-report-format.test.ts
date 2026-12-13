import { describe, expect, it } from "vitest";
import {
  addDays,
  durationLabel,
  moneyLabel,
  occupancy,
  periodEnd,
} from "@/modules/reports/format";
import { reportQuery } from "@/modules/reports/schemas";

describe("business report format", () => {
  it("computes occupancy only when there is scheduled time", () => {
    expect(occupancy(60, 540)).toBe(11);
    expect(occupancy(0, 0)).toBeNull();
    expect(occupancy(600, 540)).toBe(111);
  });
  it("labels durations and money", () => {
    expect(durationLabel(45)).toBe("45 min");
    expect(durationLabel(120)).toBe("2 h");
    expect(durationLabel(150)).toBe("2 h 30 min");
    expect(moneyLabel(1_000_000)).toMatch(/10\.000/);
  });
  it("moves local dates across months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(periodEnd("2026-12-14", 7)).toBe("2026-12-20");
    expect(periodEnd("2026-12-14", 1)).toBe("2026-12-14");
  });
  it("accepts only the offered periods", () => {
    expect(reportQuery.parse({}).days).toBe(7);
    expect(reportQuery.parse({ days: "31" }).days).toBe(31);
    expect(reportQuery.safeParse({ days: "5" }).success).toBe(false);
    expect(reportQuery.safeParse({ from: "14/12/2026" }).success).toBe(false);
  });
});
