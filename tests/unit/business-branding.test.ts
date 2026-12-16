import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import {
  brandMetadata,
  businessBrandForSlug,
  staffPhotos,
} from "@/modules/businesses/branding";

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
  it("shows the Session logo, not the platform one, in shared links", () => {
    const brand = businessBrandForSlug("session-barber-studio");
    const card = { title: "Tu turno", description: "Cambialo desde acá." };
    const metadata = brandMetadata(brand, card, "https://example.test");
    expect(JSON.stringify(metadata)).not.toContain("merivo");
    expect(metadata.metadataBase?.toString()).toBe("https://example.test/");
    expect(metadata.openGraph).toMatchObject({
      ...card,
      images: [{ url: "/brand/session/session-share.png" }],
    });
    for (const file of [brand!.iconSource, brand!.shareImage])
      expect(existsSync(`public${file}`)).toBe(true);
    expect(brandMetadata(undefined, card)).toEqual({});
  });
  it("ships a portrait for each Session barber and nobody else", () => {
    const brand = businessBrandForSlug("session-barber-studio");
    for (const name of ["Alexander", "Lautaro", " lucas ", "Miqueas"]) {
      const photos = staffPhotos(brand, name)!;
      for (const file of [photos.portrait, photos.face])
        expect(existsSync(`public${file}`)).toBe(true);
    }
    expect(staffPhotos(brand, "PruebaSESSION")).toBeUndefined();
    expect(staffPhotos(brand, "../x")).toBeUndefined();
    expect(staffPhotos(undefined, "Lucas")).toBeUndefined();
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
