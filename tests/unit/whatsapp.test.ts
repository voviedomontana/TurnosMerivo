import { describe, expect, it } from "vitest";
import {
  manageLinkMessage,
  reminderLink,
  whatsappNumber,
} from "@/modules/calendar/whatsapp";

describe("WhatsApp management link for the customer", () => {
  const booking = {
    phone: "11 5555-1234",
    business: "Alfa",
    when: "Martes, 15 de diciembre a las 11:00",
    service: "Corte & barba",
    staff: "Beto",
    url: "https://example.test/b/alfa/r/1#t=secret",
  };
  it("keeps the whole link, including its access fragment", () => {
    const link = new URL(manageLinkMessage(booking)!);
    expect(link.origin + link.pathname).toBe("https://wa.me/5491155551234");
    expect(link.hash).toBe("");
    const text = link.searchParams.get("text");
    expect(text).toContain("Corte & barba con Beto");
    expect(text?.endsWith(booking.url)).toBe(true);
  });
  it("offers nothing without a usable phone", () =>
    expect(manageLinkMessage({ ...booking, phone: "123" })).toBeNull());
});

describe("WhatsApp reminder", () => {
  it.each([
    ["11 5555-1234", "5491155551234"],
    ["011 15 5555-1234", "5491155551234"],
    ["15 5555-1234", "5491155551234"],
    ["5555-1234", "5491155551234"],
    ["+54 9 11 5555 1234", "5491155551234"],
    ["+54 11 5555 1234", "5491155551234"],
    ["0351 15 555-1234", "5493515551234"],
    ["02954 15 55-1234", "5492954551234"],
    ["351 555 1234", "5493515551234"],
    ["+598 99 123 456", "59899123456"],
  ])("completes %s", (raw, expected) =>
    expect(whatsappNumber(raw)).toBe(expected),
  );
  it.each(["", "sin teléfono", "555-1234", "123456789012345678"])(
    "does not guess %j",
    (raw) => expect(whatsappNumber(raw)).toBeNull(),
  );
  it("writes the reminder and escapes it", () => {
    const appointment = {
      customer_name: "Juan Pérez",
      phone: "11 5555-1234",
      service_name: "Corte & barba",
      date: "2026-12-16",
      start_minute: 660,
    };
    const context = { today: "2026-12-15", business: "Alfa", staff: "Beto" };
    const link = new URL(reminderLink(appointment, context)!);
    expect(link.origin + link.pathname).toBe("https://wa.me/5491155551234");
    const text = link.searchParams.get("text");
    expect(text).toMatch(/^¡Hola Juan! .* en Alfa: mañana miércoles/);
    expect(text).toContain("a las 11:00 con Beto (Corte & barba)");
    expect(reminderLink({ ...appointment, phone: null }, context)).toBeNull();
  });
});
