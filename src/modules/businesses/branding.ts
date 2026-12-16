import type { Metadata } from "next";

// Presentation only. A brand never authorizes access or selects a data tenant.
export type BusinessBrand = Readonly<{
  key: "session";
  name: string;
  logoSource: string;
  iconSource: string;
  shareImage: string;
}>;

const sessionBrand: BusinessBrand = Object.freeze({
  key: "session",
  name: "Session Barber Studio",
  // Restored from the official profile logo: white ink on transparency.
  logoSource: "/brand/session/session-logo.png",
  // The same logo over the brand background, for tab icons and link previews.
  iconSource: "/brand/session/session-icon.png",
  shareImage: "/brand/session/session-share.png",
});

// The demo business shows the same identity; its data stays separate.
const sessionSlugs = ["session-barber-studio", "session-prueba-703f3e93-e81"];

export function businessBrandForSlug(slug?: string): BusinessBrand | undefined {
  return slug && sessionSlugs.includes(slug) ? sessionBrand : undefined;
}

const sessionTeam = ["alexander", "lautaro", "lucas", "miqueas"];

/** Team portraits shipped with the brand; anyone else shows their initial. */
export function staffPhotos(brand: BusinessBrand | undefined, name: string) {
  const key = name.trim().toLowerCase();
  if (brand?.key !== "session" || !sessionTeam.includes(key)) return undefined;
  const base = `/brand/session/team/${key}`;
  return { portrait: `${base}.webp`, face: `${base}-face.webp` };
}

/** Tab icon and the card that chats such as WhatsApp show for a shared link. */
export function brandMetadata(
  brand: BusinessBrand | undefined,
  card: { title: string; description: string },
  origin = process.env.PUBLIC_BOOKING_ORIGIN,
): Metadata {
  if (!brand) return {};
  return {
    ...(origin && URL.canParse(origin)
      ? { metadataBase: new URL(origin) }
      : {}),
    description: card.description,
    icons: { icon: brand.iconSource, apple: brand.iconSource },
    openGraph: {
      type: "website",
      locale: "es_AR",
      siteName: brand.name,
      title: card.title,
      description: card.description,
      images: [
        { url: brand.shareImage, width: 1200, height: 630, alt: brand.name },
      ],
    },
    twitter: { card: "summary_large_image" },
  };
}
