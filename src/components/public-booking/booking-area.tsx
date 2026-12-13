"use client";
import { useRef } from "react";
import { ServicePrice } from "@/components/catalog/service-price";
import type { PublicCatalog } from "@/modules/businesses/public-catalog";
import { PublicReserve, type ReserveHandle } from "./reserve";

// Public booking plus the team/services catalog. Tapping a barber or a service
// opens the same guided booking with that choice; nothing is booked implicitly.
export function PublicBookingArea({
  catalog,
  notice,
  enabled,
}: {
  catalog: PublicCatalog;
  notice?: { version: string; text: string };
  enabled: boolean;
}) {
  const reserve = useRef<ReserveHandle>(null);
  function open(staffId: string, serviceId?: string) {
    reserve.current?.start(staffId, serviceId);
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    document
      .getElementById("reservar")
      ?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
  }
  return (
    <>
      {enabled && (
        <PublicReserve ref={reserve} catalog={catalog} notice={notice} />
      )}
      {catalog.professionals.length > 0 && (
        <h2 className="public-section-title" id="equipo">
          Barberos y servicios
        </h2>
      )}
      <section
        aria-label="Profesionales y servicios disponibles"
        className="business-grid"
      >
        {catalog.professionals.map((p) => (
          <article key={p.id} className="product-card team-card">
            <div className="team-card-head">
              <span className="choice-avatar" aria-hidden="true">
                {p.display_name.trim().charAt(0)}
              </span>
              <div>
                <p className="product-eyebrow">PROFESIONAL</p>
                <h2>{p.display_name}</h2>
              </div>
            </div>
            {p.bio && <p>{p.bio}</p>}
            {enabled && (
              <button
                type="button"
                className="team-book"
                onClick={() => open(p.id)}
              >
                Reservar con {p.display_name}
              </button>
            )}
            <ul className="public-service-list">
              {p.services.map((s) => (
                <li key={s.id}>
                  <div>
                    <h3>{s.name}</h3>
                    {s.description && <p>{s.description}</p>}
                    <p>{s.duration_minutes} min</p>
                  </div>
                  <div className="team-service-side">
                    <ServicePrice
                      price={s.price_cents}
                      pricing={s.pricing}
                      timezone={catalog.business.timezone}
                    />
                    {enabled && (
                      <button
                        type="button"
                        className="team-service-book"
                        aria-label={`Reservar ${s.name} con ${p.display_name}`}
                        onClick={() => open(p.id, s.id)}
                      >
                        Reservar
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </section>
    </>
  );
}
