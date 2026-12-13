import { describe, expect, it } from "vitest";
import {
  calendarFile,
  countdownLabel,
} from "@/components/public-booking/manage-helpers";

describe("public manage helpers", () => {
  const now = "2026-12-13T14:00:00.000Z";
  it("describes the time left from the server clock", () => {
    expect(countdownLabel("2026-12-13T13:00:00.000Z", now)).toBeNull();
    expect(countdownLabel("2026-12-13T14:00:20.000Z", now)).toBe("Es ahora");
    expect(countdownLabel("2026-12-13T14:40:00.000Z", now)).toBe(
      "Faltan 40 min",
    );
    expect(countdownLabel("2026-12-13T16:00:00.000Z", now)).toBe("Faltan 2 h");
    expect(countdownLabel("2026-12-13T17:20:00.000Z", now)).toBe(
      "Faltan 3 h 20 min",
    );
    expect(countdownLabel("2026-12-14T15:00:00.000Z", now)).toBe("Falta 1 día");
    expect(countdownLabel("2026-12-17T14:00:00.000Z", now)).toBe(
      "Faltan 4 días",
    );
  });
  it("builds a calendar file without access data", () => {
    const file = calendarFile({
      id: "6f1c1a52-0d7b-4b7a-9d55-2f4b2f1e0c11",
      business: "Session, Barber Studio",
      service: "Corte de pelo",
      staff: "Lucas",
      startsAt: "2026-12-16T14:00:00-03:00",
      endsAt: "2026-12-16T14:45:00-03:00",
      now,
    });
    expect(file).toContain("DTSTART:20261216T170000Z");
    expect(file).toContain("DTEND:20261216T174500Z");
    expect(file).toContain("SUMMARY:Corte de pelo · Session\\, Barber Studio");
    expect(file).toContain("\r\n");
    expect(file).not.toMatch(/https?:|#t=|token/i);
  });
});
