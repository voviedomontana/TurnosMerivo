import { describe, expect, it } from "vitest";
import { businessBrandForSlug } from "@/modules/businesses/branding";

describe("business-specific visual identity", () => {
  it("selects Session only from its exact business slug", () => {
    expect(businessBrandForSlug("session-barber-studio")).toMatchObject({
      key: "session",
      name: "Session Barber Studio",
      logoSource: "/brand/session/session-logo.png",
    });
  });
  it("shows the same identity in the demo business", () => {
    expect(businessBrandForSlug("session-prueba-703f3e93-e81")).toBe(
      businessBrandForSlug("session-barber-studio"),
    );
  });
  it.each([
    undefined,
    "session-prueba",
    "merivo",
    "other-barber-studio",
    "SESSION-BARBER-STUDIO",
    "session-barber-studio/other",
    "session-barber-studio?theme=session",
  ])("preserves platform identity for an unmatched slug %#", (slug) => {
    expect(businessBrandForSlug(slug)).toBeUndefined();
  });
});
