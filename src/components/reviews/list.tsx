"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  privateReviewPage,
  type PrivateReviewPage,
} from "@/modules/reviews/schemas";
export function PrivateReviews({
  businessId,
  initial,
}: {
  businessId: string;
  initial: PrivateReviewPage;
}) {
  const [page, setPage] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function load(cursor?: string) {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/v1/businesses/${businessId}/reviews${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`,
        { cache: "no-store" },
      );
      if (!response.ok)
        throw Error(
          "No pudimos consultar las reseñas. Verificá tu acceso e intentá nuevamente.",
        );
      setPage(privateReviewPage.parse(await response.json()));
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "No pudimos consultar las reseñas.",
      );
    } finally {
      setBusy(false);
    }
  }
  const when = (value: string) =>
    new Intl.DateTimeFormat("es-AR", {
      timeZone: page.timezone,
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(value));
  return (
    <section className="product-card">
      <h2>Opiniones de clientes</h2>
      <p>
        Reseñas enviadas desde el enlace de cada turno. No se publican en la
        web.
      </p>
      <p role="status">{message}</p>
      <div className="agenda-list">
        {page.data.map((review) => (
          <article
            className="schedule-record"
            key={review.id}
            aria-label={`Reseña de ${review.customer_name}`}
          >
            <h3>{review.customer_name}</h3>
            <strong aria-label={`${review.rating} de 5 estrellas`}>
              {"★".repeat(review.rating)}
              {"☆".repeat(5 - review.rating)} · {review.rating}/5
            </strong>
            <p>
              {review.staff_name} · {review.service_name} · Turno:{" "}
              {when(review.starts_at)}
            </p>
            {review.comment && (
              <p className="review-comment">{review.comment}</p>
            )}
            <p>Enviada: {when(review.created_at)}</p>
          </article>
        ))}
      </div>
      {!page.data.length && <p>Todavía no hay reseñas.</p>}
      {page.page.has_more && (
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => void load(page.page.next_cursor!)}
        >
          Página siguiente de reseñas
        </Button>
      )}
      <Button variant="outline" disabled={busy} onClick={() => void load()}>
        Actualizar reseñas
      </Button>
    </section>
  );
}
