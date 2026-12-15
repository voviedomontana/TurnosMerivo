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

export function businessBrandForSlug(slug?: string): BusinessBrand | undefined {
  return slug === "session-barber-studio" ? sessionBrand : undefined;
}
