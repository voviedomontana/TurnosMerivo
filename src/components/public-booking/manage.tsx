"use client";
import { useEffect, useRef, useState } from "react";
import { CalendarPlus, Check, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { calendarFile, countdownLabel } from "./manage-helpers";
import { PrivateReviewForm } from "./review";
import { publicFetch, publicCommand } from "@/modules/public-booking/client";
import {
  managementSchema,
  availabilitySchema,
  type PublicManagement,
  type PublicAvailability,
} from "@/modules/public-booking/schemas";
export function PublicManage({
  slug,
  id,
  testMode = true,
}: {
  slug: string;
  id: string;
  testMode?: boolean;
}) {
  const base = `/api/v1/public/${slug}`,
    path = `/manage/${id}`;
  const [detail, setDetail] = useState<PublicManagement | null>(null),
    [preview, setPreview] = useState<PublicAvailability | null>(null),
    [date, setDate] = useState(""),
    [slot, setSlot] = useState(""),
    [reason, setReason] = useState(""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [confirm, setConfirm] = useState(false);
  const started = useRef(false),
    generation = useRef(0),
    attempt = useRef<{
      signature: string;
      key: string;
      version: number;
    } | null>(null);
  useEffect(() => {
    const load = () => {
      const fragment = new URLSearchParams(window.location.hash.slice(1)),
        token = fragment.get("t");
      if (started.current && !token) return;
      started.current = true;
      const current = ++generation.current;
      if (window.location.hash)
        window.history.replaceState(null, "", window.location.pathname);
      publicFetch(
        base,
        path + (token ? "/exchange" : ""),
        token ? { token } : undefined,
      )
        .then((value) => {
          if (current === generation.current) {
            setDetail(managementSchema.parse(value));
            setMessage("");
          }
        })
        .catch(() => {
          if (current === generation.current) {
            setDetail(null);
            setMessage(
              "No encontramos un acceso válido. Abrí tu enlace original; UUID o teléfono no permiten recuperar este turno.",
            );
          }
        });
    };
    window.addEventListener("hashchange", load);
    load();
    return () => window.removeEventListener("hashchange", load);
  }, [base, path]);
  async function run(work: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await work();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "No pudimos completar la operación.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function refresh() {
    setDetail(managementSchema.parse(await publicFetch(base, path)));
    setPreview(null);
    setSlot("");
    setConfirm(false);
    attempt.current = null;
  }
  async function change(action: "cancel" | "reschedule") {
    if (!detail) return;
    const body =
        action === "cancel"
          ? { reason: reason || null }
          : {
              starts_at: slot,
              quote_id: preview?.quote_id,
              reason: reason || null,
            },
      signature = JSON.stringify({ action, body });
    if (attempt.current?.signature !== signature)
      attempt.current = {
        signature,
        key: crypto.randomUUID(),
        version: detail.version,
      };
    await publicCommand(
      base,
      action,
      id,
      path + `/${action}`,
      body,
      attempt.current.key,
      attempt.current.version,
    );
    await refresh();
    setMessage(
      action === "cancel"
        ? "Turno cancelado. Se liberó el horario."
        : "Turno reprogramado.",
    );
  }
  const zone = detail?.timezone;
  const when = (value: string) =>
    new Intl.DateTimeFormat("es-AR", {
      timeZone: zone,
      dateStyle: "short",
      timeStyle: "short",
      hourCycle: "h23",
    }).format(new Date(value));
  const longDay = (value: string) =>
    new Intl.DateTimeFormat("es-AR", {
      timeZone: zone,
      weekday: "long",
      day: "numeric",
      month: "long",
    }).format(new Date(value));
  const hour = (value: string) =>
    new Intl.DateTimeFormat("es-AR", {
      timeZone: zone,
      timeStyle: "short",
      hourCycle: "h23",
    }).format(new Date(value));
  const money = (cents: number) =>
    new Intl.NumberFormat("es-AR", {
      style: "currency",
      currency: "ARS",
    }).format(cents / 100);
  const confirmed = detail?.status === "confirmed";
  const countdown =
    detail && confirmed ? countdownLabel(detail.starts_at, detail.now) : null;
  function downloadCalendar() {
    if (!detail) return;
    const blob = new Blob(
      [
        calendarFile({
          id: detail.id,
          business: detail.business_name,
          service: detail.service_name,
          staff: detail.staff_name,
          startsAt: detail.starts_at,
          endsAt: detail.ends_at,
          now: detail.now,
        }),
      ],
      { type: "text/calendar;charset=utf-8" },
    );
    const url = URL.createObjectURL(blob),
      link = document.createElement("a");
    link.href = url;
    link.download = "mi-turno.ics";
    link.click();
    URL.revokeObjectURL(url);
  }
  return (
    <section className="manage">
      <header className="manage-intro">
        <p className="product-eyebrow">TU TURNO</p>
        <h1>
          Gestioná tu reserva<span>.</span>
        </h1>
        {testMode && (
          <p>Entorno descartable de prueba. No se envían mensajes.</p>
        )}
      </header>
      <p
        className={message ? "booking-feedback" : "manage-status-empty"}
        role="status"
      >
        {message}
      </p>
      {detail ? (
        <>
          <article
            className={`manage-ticket${confirmed ? "" : " manage-ticket-cancelled"}`}
          >
            <div className="manage-ticket-top">
              <span className="manage-chip">
                {confirmed ? <Check aria-hidden="true" /> : null}
                {confirmed ? "Confirmado" : "Cancelado"}
              </span>
              {countdown && (
                <span className="manage-countdown">
                  <Clock aria-hidden="true" />
                  {countdown}
                </span>
              )}
            </div>
            <p className="manage-day">{longDay(detail.starts_at)}</p>
            <p className="manage-time">
              {hour(detail.starts_at)} <span>a {hour(detail.ends_at)}</span>
            </p>
            <p className="manage-what">
              {detail.service_name} · {detail.staff_name}
            </p>
            <dl className="manage-facts">
              <div>
                <dt>Lugar</dt>
                <dd>{detail.business_name}</dd>
              </div>
              <div>
                <dt>Precio reservado</dt>
                <dd>{money(detail.price_cents)}</dd>
              </div>
            </dl>
            <p className="manage-meta">
              {when(detail.starts_at)} — {when(detail.ends_at)} (
              {detail.timezone}) · {money(detail.price_cents)} ·{" "}
              {detail.duration_minutes} min ·{" "}
              {confirmed ? "Confirmado" : "Cancelado"}
            </p>
            <div className="manage-actions">
              {confirmed && countdown && (
                <Button variant="outline" onClick={downloadCalendar}>
                  <CalendarPlus aria-hidden="true" />
                  Agregar a mi calendario
                </Button>
              )}
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => void run(refresh)}
              >
                Actualizar mi turno
              </Button>
            </div>
          </article>
          {detail.can_reschedule && (
            <form
              className="manage-card"
              onSubmit={(e) => {
                e.preventDefault();
                void run(() => change("reschedule"));
              }}
            >
              <h2>Cambiar día u horario</h2>
              <p>
                Se conservan profesional, servicio, precio y duración
                originales.
              </p>
              <div className="manage-search">
                <label>
                  Nueva fecha
                  <input
                    aria-label="Nueva fecha pública"
                    type="date"
                    required
                    value={date}
                    onChange={(e) => {
                      setDate(e.target.value);
                      setPreview(null);
                      setSlot("");
                    }}
                  />
                </label>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy || !date}
                  onClick={() =>
                    void run(async () => {
                      setPreview(
                        availabilitySchema.parse(
                          await publicFetch(
                            base,
                            path +
                              `/availability?${new URLSearchParams({ from: date, days: "1" })}`,
                          ),
                        ),
                      );
                      setSlot("");
                    })
                  }
                >
                  Buscar nuevo horario
                </Button>
              </div>
              {preview && (
                <fieldset className="manage-slots">
                  <legend>Nuevo horario público</legend>
                  {preview.slots.length ? (
                    <div className="slot-grid">
                      {preview.slots.map((s) => (
                        <label key={s.start} className="slot-chip">
                          <input
                            type="radio"
                            name="manage-slot"
                            value={s.start}
                            checked={slot === s.start}
                            onChange={() => setSlot(s.start)}
                          />
                          {s.label}
                        </label>
                      ))}
                    </div>
                  ) : (
                    <p className="booking-empty">
                      No quedan horarios libres ese día. Probá con otra fecha.
                    </p>
                  )}
                </fieldset>
              )}
              <Button disabled={busy || !slot}>
                Confirmar cambio de horario
              </Button>
            </form>
          )}
          {detail.can_cancel && (
            <div className="manage-card">
              <h2>¿No podés venir?</h2>
              <p>Cancelalo para que otra persona pueda usar el horario.</p>
              <label>
                Motivo (opcional)
                <textarea
                  maxLength={500}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </label>
              <Button
                variant="outline"
                disabled={busy}
                aria-expanded={confirm}
                onClick={() => setConfirm((v) => !v)}
              >
                Cancelar mi turno
              </Button>
              {confirm && (
                <div className="manage-confirm">
                  <p>Se conservará el registro y el horario quedará libre.</p>
                  <Button
                    disabled={busy}
                    onClick={() => void run(() => change("cancel"))}
                  >
                    Confirmar cancelación pública
                  </Button>
                </div>
              )}
            </div>
          )}
          {!detail.can_cancel && confirmed && (
            <p className="booking-notice-text">
              La cancelación ya no está habilitada por las condiciones del
              negocio.
            </p>
          )}
          <div className="manage-card">
            <PrivateReviewForm
              key={detail.version}
              slug={slug}
              id={id}
              version={detail.version}
            />
          </div>
        </>
      ) : (
        <div className="manage-card">
          <p>
            Para consultar necesitás el enlace y su acceso válido. No busques un
            turno por teléfono o email.
          </p>
        </div>
      )}
    </section>
  );
}
