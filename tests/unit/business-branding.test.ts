import { afterEach, describe, expect, it, vi } from "vitest";
import {
  businessBrandForSlug,
  usesPilotExperience,
} from "@/modules/businesses/branding";

describe("business-specific visual identity", () => {
  it("selects Session only from its exact business slug", () => {
    expect(businessBrandForSlug("session-barber-studio")).toMatchObject({
      key: "session",
      name: "Session Barber Studio",
      logoSource: "/brand/session/session-logo.png",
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

describe("pilot UX scope", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("pilots the refreshed screens with Session only", () => {
    expect(usesPilotExperience("session-barber-studio")).toBe(true);
    expect(usesPilotExperience("other-barber-studio")).toBe(false);
    expect(usesPilotExperience(undefined)).toBe(false);
  });
  it("honours test prefixes on disposable servers only", () => {
    vi.stubEnv("MERIVO_PILOT_UX_TEST_PREFIXES", "pb-,notices-ui-");
    vi.stubEnv("PUBLIC_BOOKING_ENVIRONMENT", "production");
    expect(usesPilotExperience("pb-123")).toBe(false);
    vi.stubEnv("PUBLIC_BOOKING_ENVIRONMENT", "discardable");
    expect(usesPilotExperience("pb-123")).toBe(true);
    expect(usesPilotExperience("reports-ui-1")).toBe(false);
    vi.stubEnv("MERIVO_PILOT_UX_TEST_PREFIXES", "");
    expect(usesPilotExperience("other")).toBe(false);
  });
});
