import { describe, expect, it } from "vitest";
import { businessBrandForSlug } from "@/modules/businesses/branding";

describe("business-specific visual identity", () => {
  it("selects Session only from its exact business slug", () => {
    expect(businessBrandForSlug("session-barber-studio")).toMatchObject({
      key: "session",
      name: "Session Barber Studio",
      logoSource: "/brand/session/session-reference.png",
    });
  });
  it.each([
    undefined,
    "merivo",
    "other-barber-studio",
    "SESSION-BARBER-STUDIO",
    "session-barber-studio/other",
    "session-barber-studio?theme=session",
  ])("preserves platform identity for an unmatched slug %#", (slug) => {
    expect(businessBrandForSlug(slug)).toBeUndefined();
  });
});
