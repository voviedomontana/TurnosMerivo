// Presentation only. A brand never authorizes access or selects a data tenant.
export type BusinessBrand = Readonly<{
  key: "session";
  name: string;
  logoSource: string;
}>;

const sessionBrand: BusinessBrand = Object.freeze({
  key: "session",
  name: "Session Barber Studio",
  // Restored from the official profile logo: white ink on transparency.
  logoSource: "/brand/session/session-logo.png",
});

/**
 * The refreshed UX (guided booking, staff tab bar, day view, redesigned
 * self-service) is piloted with the branded test business only. Other
 * businesses keep the classic screens while still receiving new features.
 */
export function usesPilotExperience(slug?: string) {
  if (businessBrandForSlug(slug) !== undefined) return true;
  // Disposable test servers only: lets synthetic fixtures exercise the pilot
  // screens. Ignored by any other environment, production included.
  if (!slug || process.env.PUBLIC_BOOKING_ENVIRONMENT !== "discardable")
    return false;
  return (process.env.MERIVO_PILOT_UX_TEST_PREFIXES ?? "")
    .split(",")
    .some((prefix) => prefix.length > 0 && slug.startsWith(prefix));
}

export function businessBrandForSlug(slug?: string): BusinessBrand | undefined {
  return slug === "session-barber-studio" ? sessionBrand : undefined;
}
