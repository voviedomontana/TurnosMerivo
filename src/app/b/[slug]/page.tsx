import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BrandLogo } from "@/components/brand-logo";
import { PricingBoundary } from "@/components/catalog/pricing-boundary";
import {
  brandMetadata,
  businessBrandForSlug,
} from "@/modules/businesses/branding";
import { PublicBookingArea } from "@/components/public-booking/booking-area";
import { PublicPromotion } from "@/components/public-booking/promotion";
import { publicConfig, runtimeGate } from "@/modules/public-booking/config";
import { publicQuery } from "@/modules/public-booking/repository";
import { readPublicCatalog } from "@/modules/businesses/public-catalog-repository";
import {
  resolvePublicCatalog,
  type PublicCatalog,
} from "@/modules/businesses/public-catalog";
export const dynamic = "force-dynamic";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const brand = businessBrandForSlug(slug);
  return {
    ...brandMetadata(brand, {
      title: `Reservá tu turno en ${brand?.name}`,
      description: "Elegí tu barbero, el servicio y el horario que te quede.",
    }),
    title: `Servicios y profesionales | ${brand?.name ?? "TurnosMerivo"}`,
    robots: { index: false, follow: false },
    referrer: "no-referrer",
  };
}
export default async function PublicCatalogPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const brand = businessBrandForSlug(slug);
  let catalog: PublicCatalog | null = null,
    unavailable = false;
  try {
    catalog = await resolvePublicCatalog(slug, readPublicCatalog);
  } catch {
    unavailable = true;
  }
  if (!unavailable && !catalog) notFound();
  let publicEnabled = false;
  let privacyNotice: { version: string; text: string } | undefined;
  try {
    const config = publicConfig();
    const gate = runtimeGate(config);
    privacyNotice = config.privacyNotice;
    publicEnabled =
      (await publicQuery(gate.statement, gate.values, crypto.randomUUID())) ===
      true;
  } catch {
    /* Public writes stay disabled without isolated runtime custody. */
  }
  return (
    <div className="product-shell" data-business-brand={brand?.key}>
      <header className="product-header">
        <BrandLogo href={brand ? `/b/${slug}` : "/"} brand={brand} />
        <span className="role-badge">Servicios y profesionales</span>
      </header>
      <main className="product-main">
        {catalog ? (
          <>
            <PricingBoundary
              prices={catalog.professionals.flatMap((p) =>
                p.services.map((s) => s.pricing),
              )}
            />
            <section className="product-title">
              <p className="product-eyebrow">TU PRÓXIMO CORTE EMPIEZA ACÁ</p>
              <h1>
                {catalog.business.name}
                <span>.</span>
              </h1>
              <p>
                {publicEnabled
                  ? "Reservá en un minuto con el barbero que prefieras."
                  : "Conocé a los profesionales y encontrá el servicio que buscás."}
              </p>
              {[
                catalog.business.address_line,
                catalog.business.city,
                catalog.business.region,
              ].filter(Boolean).length > 0 && (
                <p>
                  {[
                    catalog.business.address_line,
                    catalog.business.city,
                    catalog.business.region,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
              {catalog.business.phone && (
                <p>Contacto del negocio: {catalog.business.phone}</p>
              )}
              {publicEnabled && catalog.professionals.length > 0 && (
                <div className="public-hero-actions">
                  <a className="booking-primary-link" href="#reservar">
                    Reservar turno
                  </a>
                  <a className="text-link" href="#equipo">
                    Conocé a los barberos
                  </a>
                </div>
              )}
            </section>
            {!publicEnabled && (
              <aside className="access-note">
                <strong>La reserva online todavía no está habilitada.</strong>
                <p>Por ahora, coordiná tu turno directamente con el negocio.</p>
              </aside>
            )}
            <PublicPromotion catalog={catalog} />
            <PublicBookingArea
              catalog={catalog}
              notice={privacyNotice}
              enabled={publicEnabled}
            />
            {!catalog.professionals.length && (
              <section className="product-card">
                <h2>El catálogo se está preparando</h2>
                <p>
                  El negocio todavía no tiene profesionales con servicios
                  disponibles online.
                </p>
              </section>
            )}
          </>
        ) : (
          <section className="product-card">
            <h1>No pudimos cargar el catálogo.</h1>
            <p>Intentá nuevamente más tarde.</p>
          </section>
        )}
      </main>
      <footer className="product-footer">
        <strong>{brand?.name ?? "MERIVO"}</strong>
        <p>Tu próximo turno, más cerca.</p>
      </footer>
    </div>
  );
}
