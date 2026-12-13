import { describe, expect, it } from "vitest";
import {
  customerHistoryRow,
  decodeHistoryCursor,
  encodeHistoryCursor,
  historyQuery,
} from "@/modules/customers/history";

describe("customer history schemas", () => {
  it("round-trips the keyset cursor", () => {
    const value = {
      before: "2026-12-10T13:00:00+00:00",
      before_id: "7d100000-0000-4000-8000-000000000001",
    };
    expect(decodeHistoryCursor(encodeHistoryCursor(value))).toEqual(value);
    expect(() => decodeHistoryCursor("e30")).toThrow();
  });
  it("validates paging input", () => {
    expect(historyQuery.parse({}).limit).toBe(20);
    expect(historyQuery.safeParse({ limit: "101" }).success).toBe(false);
    expect(historyQuery.safeParse({ cursor: "a+b" }).success).toBe(false);
  });
  it("parses an empty history", () => {
    const row = customerHistoryRow.parse({
      timezone: "America/Argentina/Buenos_Aires",
      now: "2026-12-13T12:00:00+00:00",
      summary: {
        visits: 0,
        attended: 0,
        absent: 0,
        cancelled: 0,
        spent_cents: 0,
        first_visit_at: null,
        last_visit_at: null,
        next: null,
        top_service: null,
        top_staff: null,
      },
      data: [],
      page: { has_more: false, next: null },
    });
    expect(row.data).toEqual([]);
  });
});
