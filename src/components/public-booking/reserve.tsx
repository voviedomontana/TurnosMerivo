"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { z } from "zod";
import { Check, ChevronLeft, ChevronRight, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ServicePrice } from "@/components/catalog/service-price";
import type { PublicCatalog } from "@/modules/businesses/public-catalog";
import {
  businessBrandForSlug,
  staffPhotos,
} from "@/modules/businesses/branding";
import { instagramHandle } from "@/modules/customers/instagram";
import { manageLinkMessage } from "@/modules/calendar/whatsapp";
import {
  publicFetch,
  publicCommand,
  PublicClientError,
} from "@/modules/public-booking/client";
import {
  availabilitySchema,
  type PublicAvailability,
} from "@/modules/public-booking/schemas";
import {
  addDays,
  dayParts,
  groupSlots,
  todayIn,
  type BookingStep,
} from "./reserve-helpers";

const STEPS: { id: BookingStep; label: string }[] = [
  { id: 1, label: "Barbero" },
  { id: 2, label: "Servicio" },
  { id: 3, label: "Día y hora" },
  { id: 4, label: "Tus datos" },
];
// The API accepts at most seven days per availability query and quote.
const WINDOW_DAYS = 7;
const RETRYABLE = [
  "VALIDATION_ERROR",
  "PRECONDITION_FAILED",
  "SLOT_TAKEN",
  "TIME_NOT_ALLOWED",
  "PUBLIC_CREATION_UNSUPPORTED",
];
const FRIENDLY: Record<string, string> = {
  SLOT_TAKEN:
    "Ese horario se acaba de ocupar. Actualizamos la disponibilidad: elegí otro.",
  TIME_NOT_ALLOWED:
    "Ese horario ya no se puede reservar. Actualizamos la disponibilidad: elegí otro.",
  PRECONDITION_FAILED:
    "La disponibilidad o el precio cambiaron. Actualizamos los horarios: revisalos antes de confirmar.",
};

type Feedback = { tone: "info" | "error" | "success"; text: string } | null;

function StaffAvatar({ name, photo }: { name: string; photo?: string }) {
  return photo ? (
    <Image
      className="choice-avatar"
      src={photo}
      alt=""
      width={192}
      height={192}
      unoptimized
    />
  ) : (
    <span className="choice-avatar" aria-hidden="true">
      {name.trim().charAt(0)}
    </span>
  );
}

export function PublicReserve({
  catalog,
  notice,
}: {
  catalog: PublicCatalog;
  notice?: { version: string; text: string };
}) {
  const slug = catalog.business.slug,
    base = `/api/v1/public/${slug}`,
    timezone = catalog.business.timezone,
    today = todayIn(timezone),
    brand = businessBrandForSlug(slug);
  const [attempt, setAttempt] = useState<{
      id: string;
      privacy_policy_version: string | null;
      require_email: boolean;
    } | null>(null),
    [busy, setBusy] = useState(false),
    [feedback, setFeedback] = useState<Feedback>(null),
    [step, setStep] = useState<BookingStep>(1),
    [staff, setStaff] = useState(""),
    [service, setService] = useState(""),
    [weekStart, setWeekStart] = useState(today),
    [day, setDay] = useState(""),
    [preview, setPreview] = useState<PublicAvailability | null>(null),
    [loadedFor, setLoadedFor] = useState(""),
    [loading, setLoading] = useState(false),
    [expired, setExpired] = useState(false),
    [slot, setSlot] = useState(""),
    [locked, setLocked] = useState(false),
    [result, setResult] = useState<{
      manage_url: string;
      whatsapp: string | null;
    } | null>(null);
  const draft = useRef<{
    body: unknown;
    id: string;
    key: string;
    phone: string;
  } | null>(null);
  const request = useRef(0);
  const professional = catalog.professionals.find((p) => p.id === staff);
  const chosenService = professional?.services.find((s) => s.id === service);
  const windowKey = `${staff}|${service}|${weekStart}`;
  const current = preview && loadedFor === windowKey ? preview : null;
  const chosenSlot = current?.slots.find((s) => s.start === slot);

  useEffect(() => {
    const pricing = preview?.pricing;
    if (!pricing?.valid_until || locked || draft.current) return;
    const timer = setTimeout(
      () => {
        setPreview(null);
        setSlot("");
        setExpired(true);
        setStep(3);
        setFeedback({
          tone: "info",
          text: "La cotización venció. Consultá nuevamente los horarios y el precio.",
        });
      },
      Math.min(
        Math.max(
          0,
          Date.parse(pricing.valid_until) - Date.parse(pricing.evaluated_at),
        ) + 100,
        2147483647,
      ),
    );
    return () => clearTimeout(timer);
  }, [preview, locked]);

  // Called only from user actions: a change of barber, service or week
  // invalidates the previous slot and quote before the new window loads.
  async function load(staffId: string, serviceId: string, from: string) {
    const id = ++request.current;
    setLoading(true);
    setExpired(false);
    setSlot("");
    try {
      const value = availabilitySchema.parse(
        await publicFetch(
          base,
          `/availability?${new URLSearchParams({ staff_id: staffId, service_id: serviceId, from, days: String(WINDOW_DAYS) })}`,
        ),
      );
      if (id !== request.current) return;
      setPreview(value);
      setLoadedFor(`${staffId}|${serviceId}|${from}`);
      setDay((selected) =>
        value.slots.some((s) => s.date === selected)
          ? selected
          : (value.slots[0]?.date ?? from),
      );
    } catch (error) {
      if (id !== request.current) return;
      setPreview(null);
      setFeedback({
        tone: "error",
        text:
          error instanceof Error
            ? error.message
            : "No pudimos consultar los horarios.",
      });
    } finally {
      if (id === request.current) setLoading(false);
    }
  }

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setFeedback(null);
    try {
      await work();
    } catch (error) {
      const code = error instanceof PublicClientError ? error.code : "";
      setFeedback({
        tone: "error",
        text:
          FRIENDLY[code] ??
          (error instanceof Error
            ? error.message
            : "No pudimos completar la operación."),
      });
    } finally {
      setBusy(false);
    }
  }
  async function begin() {
    const id = crypto.randomUUID();
    setAttempt(
      z
        .object({
          id: z.uuid(),
          privacy_policy_version: z.string().nullable(),
          require_email: z.boolean(),
        })
        .parse(await publicFetch(base, "/attempts", { id })),
    );
  }
  async function submit(form: HTMLFormElement) {
    if (!attempt || !current || !slot) return;
    if (!draft.current) {
      const fields = new FormData(form),
        id = crypto.randomUUID(),
        instagram = instagramHandle(String(fields.get("instagram") ?? ""));
      if (!instagram)
        throw new Error(
          "Revisá tu Instagram: escribí sólo tu usuario, por ejemplo @tuusuario.",
        );
      draft.current = {
        id,
        key: crypto.randomUUID(),
        phone: String(fields.get("phone_raw") ?? ""),
        body: {
          id,
          attempt_id: attempt.id,
          staff_id: staff,
          service_id: service,
          starts_at: slot,
          quote_id: current.quote_id,
          customer: {
            full_name: fields.get("full_name"),
            phone_raw: fields.get("phone_raw"),
            email: fields.get("email") || null,
            instagram_handle: instagram,
          },
          privacy_policy_version: attempt.privacy_policy_version,
        },
      };
    }
    setLocked(true);
    const pending = draft.current;
    try {
      const response = z
        .object({
          manage_url: z
            .string()
            .regex(/^\/b\/[a-z0-9-]+\/r\/[a-f0-9-]+#t=[A-Za-z0-9_-]{43}$/),
        })
        .parse(
          await publicCommand(
            base,
            "create",
            pending.id,
            "/appointments",
            pending.body,
            pending.key,
          ),
        );
      setResult({
        ...response,
        whatsapp: manageLinkMessage({
          phone: pending.phone,
          business: catalog.business.name,
          when: chosenSlot
            ? `${dayParts(chosenSlot.date).long} a las ${chosenSlot.label}`
            : "",
          service: chosenService?.name ?? "",
          staff: professional?.display_name ?? "",
          url: new URL(response.manage_url, window.location.origin).href,
        }),
      });
      setFeedback({
        tone: "success",
        text: "Turno confirmado. Guardá el enlace de gestión.",
      });
    } catch (error) {
      if (
        error instanceof PublicClientError &&
        RETRYABLE.includes(error.code)
      ) {
        setLocked(false);
        draft.current = null;
        if (
          ["PRECONDITION_FAILED", "SLOT_TAKEN", "TIME_NOT_ALLOWED"].includes(
            error.code,
          )
        ) {
          setPreview(null);
          setSlot("");
          setStep(3);
          void load(staff, service, weekStart);
        }
      }
      throw error;
    }
  }

  function chooseStaff(id: string) {
    const next = catalog.professionals.find((p) => p.id === id);
    const keeps = Boolean(next?.services.some((s) => s.id === service));
    setStaff(id);
    setPreview(null);
    setSlot("");
    if (!keeps) setService("");
    setStep(keeps ? 3 : 2);
    if (keeps) void load(id, service, weekStart);
  }
  function chooseService(id: string) {
    setService(id);
    setPreview(null);
    setSlot("");
    setStep(3);
    void load(staff, id, weekStart);
  }
  function goToWeek(from: string, selectDay?: string) {
    const start = from < today ? today : from;
    setWeekStart(start);
    setDay(selectDay ?? "");
    setPreview(null);
    setSlot("");
    void load(staff, service, start);
  }
  const reachable = (s: BookingStep) =>
    !locked &&
    (s === 1 ||
      (s === 2 && Boolean(staff)) ||
      (s === 3 && Boolean(staff && service)) ||
      (s === 4 && Boolean(slot)));
  const noticeMismatch = Boolean(
    attempt &&
    (!attempt.privacy_policy_version ||
      (!locked && notice && notice.version !== attempt.privacy_policy_version)),
  );
  const daySlots = current?.slots.filter((s) => s.date === day) ?? [];
  const week = Array.from({ length: WINDOW_DAYS }, (_, i) =>
    addDays(weekStart, i),
  );
  const summaryPrice = current ? (
    <ServicePrice
      price={current.price_cents}
      pricing={current.pricing ?? undefined}
      timezone={current.timezone}
    />
  ) : chosenService ? (
    <ServicePrice
      price={chosenService.price_cents}
      pricing={chosenService.pricing}
      timezone={timezone}
      compact
    />
  ) : null;

  const feedbackNode = feedback ? (
    <p
      className={`booking-feedback booking-feedback-${feedback.tone}`}
      role={feedback.tone === "error" ? "alert" : "status"}
    >
      {feedback.text}
    </p>
  ) : (
    <p className="sr-only" role="status" />
  );

  return (
    <section
      className="product-card booking"
      id="reservar"
      aria-labelledby="booking-title"
    >
      <p className="product-eyebrow">
        {notice ? "RESERVÁ TU TURNO" : "RESERVA DE PRUEBA"}
      </p>
      <h2 id="booking-title">
        {result ? "Turno confirmado" : "Elegí tu próximo turno"}
      </h2>
      {!result && (
        <p>
          {notice
            ? "Elegí tu barbero, el servicio y un horario libre. Sin crear cuenta."
            : "Entorno descartable. Usá únicamente datos ficticios. No se enviarán mensajes."}
        </p>
      )}
      {feedbackNode}
      {result ? (
        <div className="booking-done">
          <span className="booking-done-icon" aria-hidden="true">
            <Check />
          </span>
          <dl className="booking-summary-list">
            <div>
              <dt>Barbero</dt>
              <dd>{professional?.display_name}</dd>
            </div>
            <div>
              <dt>Servicio</dt>
              <dd>{chosenService?.name}</dd>
            </div>
            {chosenSlot && (
              <div>
                <dt>Turno</dt>
                <dd>
                  {dayParts(chosenSlot.date).long} · {chosenSlot.label} hs
                </dd>
              </div>
            )}
          </dl>
          <a className="booking-primary-link" href={result.manage_url}>
            Abrir y guardar mi enlace de gestión
          </a>
          {result.whatsapp && (
            <Button asChild variant="outline">
              <a
                href={result.whatsapp}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle aria-hidden="true" /> Enviarme el enlace por
                WhatsApp
              </a>
            </Button>
          )}
          <p className="field-hint">
            Con ese enlace podés consultar, reprogramar o cancelar tu turno. Si
            perdés el enlace, el navegador y la cookie, no se garantiza
            recuperar el acceso automáticamente.
          </p>
        </div>
      ) : !attempt ? (
        <>
          <ol className="booking-intro">
            {STEPS.map((s) => (
              <li key={s.id}>
                <span aria-hidden="true">{s.id}</span>
                {s.label}
              </li>
            ))}
          </ol>
          <Button disabled={busy} onClick={() => void run(begin)}>
            {busy
              ? "Preparando…"
              : notice
                ? "Comenzar reserva"
                : "Comenzar reserva de prueba"}
          </Button>
        </>
      ) : (
        <>
          <nav aria-label="Pasos de la reserva">
            <ol className="booking-steps">
              {STEPS.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    disabled={!reachable(s.id)}
                    aria-current={step === s.id ? "step" : undefined}
                    data-done={
                      (s.id === 1 && staff) ||
                      (s.id === 2 && service) ||
                      (s.id === 3 && slot)
                        ? ""
                        : undefined
                    }
                    onClick={() => setStep(s.id)}
                  >
                    <span aria-hidden="true">{s.id}</span>
                    {s.label}
                  </button>
                </li>
              ))}
            </ol>
          </nav>
          {noticeMismatch && (
            <p className="booking-feedback booking-feedback-error">
              El aviso de privacidad no está disponible o cambió. No se puede
              confirmar.
            </p>
          )}
          <div className="booking-layout">
            <form
              className="booking-form"
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.currentTarget;
                if (step !== 4) return;
                void run(() => submit(form));
              }}
            >
              <fieldset
                className="booking-panel"
                hidden={step !== 1}
                disabled={locked}
              >
                <legend>¿Con quién te querés atender?</legend>
                <div className="choice-grid">
                  {catalog.professionals.map((p) => (
                    <label className="choice-card" key={p.id}>
                      <input
                        type="radio"
                        name="staff"
                        value={p.id}
                        checked={staff === p.id}
                        onChange={() => chooseStaff(p.id)}
                      />
                      <StaffAvatar
                        name={p.display_name}
                        photo={staffPhotos(brand, p.display_name)?.face}
                      />
                      <span className="choice-text">
                        <strong>{p.display_name}</strong>
                        <span>
                          {`${p.services.length} ${p.services.length === 1 ? "servicio" : "servicios"}`}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset
                className="booking-panel"
                hidden={step !== 2}
                disabled={locked}
              >
                <legend>
                  Servicio con {professional?.display_name ?? "tu barbero"}
                </legend>
                <div className="choice-grid">
                  {professional?.services.map((s) => (
                    <label className="choice-card" key={s.id}>
                      <input
                        type="radio"
                        name="service"
                        value={s.id}
                        checked={service === s.id}
                        onChange={() => chooseService(s.id)}
                      />
                      <span className="choice-text">
                        <strong>{s.name}</strong>
                        <span>{s.duration_minutes} min</span>
                        {s.description && <span>{s.description}</span>}
                      </span>
                      <ServicePrice
                        price={s.price_cents}
                        pricing={s.pricing}
                        timezone={timezone}
                        compact
                      />
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset
                className="booking-panel"
                hidden={step !== 3}
                disabled={locked}
              >
                <legend>Elegí día y horario</legend>
                <div className="week-nav">
                  <button
                    type="button"
                    className="icon-button"
                    aria-label="Semana anterior"
                    disabled={weekStart <= today || loading}
                    onClick={() => goToWeek(addDays(weekStart, -WINDOW_DAYS))}
                  >
                    <ChevronLeft aria-hidden="true" />
                  </button>
                  <p>
                    {dayParts(week[0]).short} al{" "}
                    {dayParts(week[WINDOW_DAYS - 1]).short}
                  </p>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label="Semana siguiente"
                    disabled={loading}
                    onClick={() => goToWeek(addDays(weekStart, WINDOW_DAYS))}
                  >
                    <ChevronRight aria-hidden="true" />
                  </button>
                </div>
                <div
                  className="day-strip"
                  role="radiogroup"
                  aria-label="Día"
                  aria-busy={loading}
                >
                  {week.map((d) => {
                    const count =
                      current?.slots.filter((s) => s.date === d).length ?? 0;
                    const parts = dayParts(d);
                    return (
                      <label className="day-chip" key={d}>
                        <input
                          type="radio"
                          name="day"
                          value={d}
                          checked={day === d}
                          disabled={!current || count === 0}
                          onChange={() => {
                            setDay(d);
                            setSlot("");
                          }}
                        />
                        <span>{d === today ? "Hoy" : parts.weekday}</span>
                        <strong>{parts.day}</strong>
                        <small>
                          {!current
                            ? "…"
                            : count
                              ? `${count} libres`
                              : "Sin lugar"}
                        </small>
                      </label>
                    );
                  })}
                </div>
                <label className="date-jump">
                  Ir a otra fecha
                  <input
                    aria-label="Fecha pública"
                    type="date"
                    min={today}
                    value={day || weekStart}
                    onChange={(e) => {
                      if (e.target.value)
                        goToWeek(e.target.value, e.target.value);
                    }}
                  />
                </label>
                {loading ? (
                  <p className="booking-loading" role="status">
                    Buscando horarios libres…
                  </p>
                ) : expired ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void load(staff, service, weekStart)}
                  >
                    Actualizar horarios y precio
                  </Button>
                ) : current && current.slots.length === 0 ? (
                  <div className="booking-empty">
                    <strong>No hay horarios libres en estos días.</strong>
                    <p>Probá con la semana siguiente o con otro barbero.</p>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => goToWeek(addDays(weekStart, WINDOW_DAYS))}
                    >
                      Ver semana siguiente
                    </Button>
                  </div>
                ) : current ? (
                  <>
                    <p className="field-hint">
                      {dayParts(day).long} · {current.duration_minutes} min ·
                      Horarios de {current.timezone}
                    </p>
                    {groupSlots(daySlots).map((g) => (
                      <div
                        key={g.label}
                        className="slot-group"
                        role="radiogroup"
                        aria-label={`Horarios de la ${g.label.toLowerCase()}`}
                      >
                        <p>{g.label}</p>
                        <div className="slot-grid">
                          {g.slots.map((s) => (
                            <label className="slot-chip" key={s.start}>
                              <input
                                type="radio"
                                name="slot"
                                value={s.start}
                                checked={slot === s.start}
                                onChange={() => setSlot(s.start)}
                              />
                              <span>{s.label}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    ))}
                  </>
                ) : null}
                <Button
                  type="button"
                  // Pinned to the screen bottom only once a time is chosen, so
                  // the disabled button never covers the date picker.
                  className={slot ? "booking-next" : undefined}
                  disabled={!slot}
                  onClick={() => setStep(4)}
                >
                  Continuar
                </Button>
              </fieldset>

              <fieldset
                className="booking-panel"
                hidden={step !== 4}
                disabled={busy || locked}
              >
                <legend>Tus datos</legend>
                <label>
                  Nombre
                  <input
                    name="full_name"
                    autoComplete="off"
                    required
                    maxLength={120}
                  />
                </label>
                <label>
                  Teléfono declarado
                  <input
                    name="phone_raw"
                    type="tel"
                    inputMode="tel"
                    autoComplete="off"
                    required
                    maxLength={64}
                  />
                </label>
                <p className="field-hint">
                  Un teléfono compartido no identifica a una persona ni
                  demuestra su propiedad.
                </p>
                <label>
                  Instagram
                  <input
                    name="instagram"
                    required
                    placeholder="@tuusuario"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    maxLength={120}
                  />
                </label>
                {/* Only for a business whose settings still demand an email. */}
                {attempt.require_email && (
                  <label>
                    Email
                    <input
                      name="email"
                      required
                      type="email"
                      autoComplete="off"
                      maxLength={254}
                    />
                  </label>
                )}
                <details className="booking-notice">
                  <summary>
                    {notice
                      ? "Aviso de privacidad"
                      : "Aviso de privacidad de prueba"}
                  </summary>
                  {notice ? (
                    <p>{notice.text}</p>
                  ) : (
                    <p>
                      Usá datos ficticios: se guardan sólo mientras exista este
                      entorno descartable para probar la reserva y su gestión.
                      No se envían mensajes ni se autoriza marketing. Un
                      contacto declarado no acredita identidad o propiedad. Este
                      aviso de prueba no habilita captar datos reales.
                    </p>
                  )}
                </details>
                <label className="check-label">
                  <input type="checkbox" required name="privacy" />
                  <span>
                    {notice
                      ? "Leí el aviso de privacidad y acepto el tratamiento para gestionar mi turno ("
                      : "Acepto usar datos ficticios y leí el aviso de prueba ("}
                    {attempt.privacy_policy_version ?? "no disponible"}). Este
                    registro no autoriza marketing.
                  </span>
                </label>
              </fieldset>
              {step === 4 && locked && (
                <p className="booking-feedback booking-feedback-info">
                  Si no recibiste respuesta, reintentá esta misma confirmación;
                  no generes otra reserva.
                </p>
              )}
              {step === 4 && (
                <Button
                  disabled={busy || !slot || noticeMismatch || !current}
                  aria-busy={busy}
                >
                  {busy
                    ? "Confirmando…"
                    : locked
                      ? "Reintentar confirmación"
                      : notice
                        ? "Confirmar reserva"
                        : "Confirmar reserva de prueba"}
                </Button>
              )}
            </form>
            <aside className="booking-summary" aria-label="Resumen del turno">
              <p className="product-eyebrow">TU TURNO</p>
              <dl className="booking-summary-list">
                <div>
                  <dt>Barbero</dt>
                  <dd>{professional?.display_name ?? "Sin elegir"}</dd>
                </div>
                <div>
                  <dt>Servicio</dt>
                  <dd>
                    {chosenService
                      ? `${chosenService.name} · ${chosenService.duration_minutes} min`
                      : "Sin elegir"}
                  </dd>
                </div>
                <div>
                  <dt>Día y hora</dt>
                  <dd>
                    {chosenSlot
                      ? `${dayParts(chosenSlot.date).long} · ${chosenSlot.label} hs`
                      : "Sin elegir"}
                  </dd>
                </div>
              </dl>
              {summaryPrice}
            </aside>
          </div>
        </>
      )}
    </section>
  );
}
