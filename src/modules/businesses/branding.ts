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

// The demo business shows the same identity; its data stays separate.
const sessionSlugs = ["session-barber-studio", "session-prueba-703f3e93-e81"];

export function businessBrandForSlug(slug?: string): BusinessBrand | undefined {
  return slug && sessionSlugs.includes(slug) ? sessionBrand : undefined;
}
