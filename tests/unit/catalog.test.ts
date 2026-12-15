import { describe, expect, it } from "vitest";
import { moneyToCents, serviceInput } from "@/modules/services/schemas";
import { staffInput } from "@/modules/staff/schemas";
describe("catalog input boundaries", () => {
  it.each([
    ["1250,50", 125050],
    ["0", 0],
    ["12.1", 1210],
    ["21474836.47", 2147483647],
  ])("converts %s without floating-point rounding", (input, expected) =>
    expect(moneyToCents(input)).toBe(expected),
  );
  it.each(["-1", "1.234", "1.000,50", "1e3", "21474836.48", ""])(
    "rejects ambiguous/invalid money %s",
    (input) => expect(() => moneyToCents(input)).toThrow(),
  );
  it.each([4, 481, 1.5])("rejects invalid duration %s", (duration) =>
    expect(
      serviceInput.safeParse({
        name: "Corte",
        price_cents: 100,
        duration_minutes: duration,
      }).success,
    ).toBe(false),
  );
  it("normalizes names and rejects authority fields", () => {
    expect(
      serviceInput.parse({
        name: " Corte ",
        price_cents: 1,
        duration_minutes: 5,
      }).name,
    ).toBe("Corte");
    expect(
      serviceInput.safeParse({
        name: "Corte",
        price_cents: 1,
        duration_minutes: 5,
        role: "owner",
      }).success,
    ).toBe(false);
  });
  it("allows an unlinked professional and rejects duplicate service selections", () => {
    expect(staffInput.parse({ display_name: "Ana" }).member_id).toBe(null);
    const service_id = "37000000-0000-4000-8000-000000000001";
    expect(
      staffInput.safeParse({
        display_name: "Ana",
        assignments: [{ service_id }, { service_id }],
      }).success,
    ).toBe(false);
  });
});
