import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { BrandLogo } from "@/components/brand-logo";
import { businessBrandForSlug } from "@/modules/businesses/branding";
import { PublicManage } from "@/components/public-booking/manage";
import { isBusinessSlug } from "@/modules/businesses/schemas";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return {
    title: `Gestionar mi turno | ${businessBrandForSlug(slug)?.name ?? "Merivo"}`,
    robots: { index: false, follow: false },
    referrer: "no-referrer",
  };
}
export default async function ManagePage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const brand = businessBrandForSlug(slug);
  if (!isBusinessSlug(slug) || !z.uuid().safeParse(id).success) notFound();
  return (
    <div className="product-shell" data-business-brand={brand?.key}>
      <header className="product-header">
        <BrandLogo href={`/b/${slug}`} brand={brand} />
      </header>
      <main className="product-main">
        <PublicManage
          key={`${slug}:${id}`}
          slug={slug}
          id={id}
          testMode={process.env.PUBLIC_BOOKING_ENVIRONMENT !== "production"}
        />
      </main>
    </div>
  );
}
