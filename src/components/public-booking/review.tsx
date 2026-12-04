"use client";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  publicCommand,
  publicFetch,
  PublicClientError,
} from "@/modules/public-booking/client";
import {
  reviewInput,
  reviewReceipt,
  reviewStatus,
} from "@/modules/reviews/schemas";
export function PrivateReviewForm({
  slug,
  id,
  version,
}: {
  slug: string;
  id: string;
  version: number;
}) {
  const base = `/api/v1/public/${slug}`,
    path = `/manage/${id}/review`;
  const [state, setState] = useState<z.infer<typeof reviewStatus> | null>(null);
  const [rating, setRating] = useState("");
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const attempt = useRef<{ signature: string; key: string } | null>(null);
  useEffect(() => {
    let active = true;
    publicFetch(base, path)
      .then((value) => {
        if (active) setState(reviewStatus.parse(value));
      })
      .catch(() => {
        if (active)
          setMessage(
            "Las reseñas todavía no están disponibles en este entorno.",
          );
      });
    return () => {
      active = false;
    };
  }, [base, path, version]);
  async function submit() {
    setBusy(true);
    setMessage("");
    try {
      const input = reviewInput.parse({ rating: Number(rating), comment });
      const signature = JSON.stringify([version, input]);
      if (attempt.current?.signature !== signature)
        attempt.current = { signature, key: crypto.randomUUID() };
      reviewReceipt.parse(
        await publicCommand(
          base,
          "review",
          id,
          path,
          input,
          attempt.current.key,
          version,
        ),
      );
      setState({ submitted: true, can_submit: false });
      setComment("");
      setMessage("Gracias. Tu reseña fue enviada a la administración.");
    } catch (error) {
      setMessage(
        error instanceof z.ZodError
          ? "Elegí de 1 a 5 estrellas y revisá el comentario."
          : error instanceof PublicClientError
            ? error.message
            : "No pudimos confirmar el envío. Volvé a intentar con los mismos datos.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="review-section">
      <h3>Tu opinión</h3>
      <p>
        Las estrellas y el comentario sólo serán visibles para la
        administración.
      </p>
      <p aria-live="polite" aria-label="Estado de la reseña">
        {message}
      </p>
      {state?.submitted ? (
        <p>Ya enviaste una reseña para este turno.</p>
      ) : state?.can_submit ? (
        <form
          className="access-form"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <label>
            Estrellas
            <select
              aria-label="Estrellas de la reseña"
              required
              value={rating}
              onChange={(event) => setRating(event.target.value)}
              disabled={busy}
            >
              <option value="">Elegí una valoración</option>
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n} de 5 estrellas
                </option>
              ))}
            </select>
          </label>
          <label>
            Comentario (opcional)
            <textarea
              aria-label="Comentario de la reseña"
              maxLength={2000}
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              disabled={busy}
            />
          </label>
          <Button disabled={busy}>Enviar reseña privada</Button>
        </form>
      ) : state ? (
        <p>
          Podrás dejar tu reseña después del horario de finalización, mientras
          tu enlace siga vigente.
        </p>
      ) : null}
    </section>
  );
}
