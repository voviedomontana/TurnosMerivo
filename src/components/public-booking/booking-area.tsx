import Image from "next/image";
import { ServicePrice } from "@/components/catalog/service-price";
import type { PublicCatalog } from "@/modules/businesses/public-catalog";
import {
  businessBrandForSlug,
  staffPhotos,
} from "@/modules/businesses/branding";
import { PublicReserve } from "./reserve";

// Booking happens only in the guided flow at the top. The team section presents
// each barber; services and prices appear there only while booking is closed.
export function PublicBookingArea({
  catalog,
  notice,
  enabled,
}: {
  catalog: PublicCatalog;
  notice?: { version: string; text: string };
  enabled: boolean;
}) {
  const brand = businessBrandForSlug(catalog.business.slug);
  return (
    <>
      {enabled && <PublicReserve catalog={catalog} notice={notice} />}
      {catalog.professionals.length > 0 && (
        <section aria-labelledby="equipo">
          <h2 className="public-section-title" id="equipo">
            {enabled ? "Conocé a los barberos" : "Barberos y servicios"}
          </h2>
          <div className="team-grid">
            {catalog.professionals.map((p) => {
              const photo = staffPhotos(brand, p.display_name);
              return (
                <article key={p.id} className="product-card team-card">
                  {photo ? (
                    <Image
                      className="team-photo"
                      src={photo.portrait}
                      alt={`Foto de ${p.display_name}`}
                      width={800}
                      height={1000}
                      unoptimized
                    />
                  ) : (
                    <span
                      className="team-photo team-photo-empty"
                      aria-hidden="true"
                    >
                      {p.display_name.trim().charAt(0)}
                    </span>
                  )}
                  <div className="team-bio">
                    <h3>{p.display_name}</h3>
                    <p>
                      {p.bio ?? `Parte del equipo de ${catalog.business.name}.`}
                    </p>
                    {!enabled && (
                      <ul className="public-service-list">
                        {p.services.map((s) => (
                          <li key={s.id}>
                            <div>
                              <h4>{s.name}</h4>
                              {s.description && <p>{s.description}</p>}
                              <p>{s.duration_minutes} min</p>
                            </div>
                            <ServicePrice
                              price={s.price_cents}
                              pricing={s.pricing}
                              timezone={catalog.business.timezone}
                            />
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}
