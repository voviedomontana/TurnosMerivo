"use client";
import { ifMatchHeaders } from "@/lib/http/if-match";
import { useRef, useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  attendancePage,
  type AttendanceItem,
  type AttendancePage,
} from "@/modules/attendance/schemas";

export function ClassicAttendanceManager({
  businessId,
  initial,
}: {
  businessId: string;
  initial: AttendancePage;
}) {
  const [page, setPage] = useState(initial);
  const [from, setFrom] = useState(initial.from);
  const [days, setDays] = useState("1");
  const [incidents, setIncidents] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [status, setStatus] = useState<AttendanceItem["status"]>("arrived");
  const [arrival, setArrival] = useState("");
  const [reason, setReason] = useState("");
  const attempt = useRef<{ fingerprint: string; key: string } | null>(null);
  const base = `/api/v1/businesses/${businessId}`;
  async function call(
    path: string,
    body?: unknown,
    extra?: Record<string, string>,
  ) {
    const response = await fetch(base + path, {
      method: body === undefined ? "GET" : "POST",
      cache: "no-store",
      headers: { "Content-Type": "application/json", ...extra },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const value: unknown = await response.json();
    if (!response.ok) {
      const problem = z.object({ title: z.string() }).safeParse(value);
      throw Error(
        problem.success
          ? problem.data.title
          : "No pudimos registrar la asistencia.",
      );
    }
    return value;
  }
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
  async function refresh(cursor?: string) {
    const query = new URLSearchParams({
      from,
      days,
      incidents: String(incidents),
      ...(cursor ? { cursor } : {}),
    });
    setPage(attendancePage.parse(await call(`/attendance?${query}`)));
  }
  async function mark(
    item: AttendanceItem,
    next: AttendanceItem["status"],
    correcting = false,
  ) {
    const body = {
      status: next,
      ...(correcting
        ? {
            ...(reason.trim() ? { reason: reason.trim() } : {}),
            ...(next === "arrived" && arrival
              ? { arrived_at: new Date(arrival).toISOString() }
              : {}),
          }
        : {}),
    };
    const fingerprint = JSON.stringify([
      item.id,
      item.appointment_version,
      item.version,
      body,
    ]);
    if (attempt.current?.fingerprint !== fingerprint)
      attempt.current = { fingerprint, key: crypto.randomUUID() };
    await call(`/appointments/${item.id}/attendance`, body, {
      "Idempotency-Key": attempt.current.key,
      ...ifMatchHeaders(`"${item.appointment_version}:${item.version}"`),
    });
    attempt.current = null;
    setEditing(null);
    setReason("");
    setArrival("");
    await refresh();
    setMessage("Asistencia registrada.");
  }
  const time = (value: string) =>
    new Intl.DateTimeFormat("es-AR", {
      timeZone: page.timezone,
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(value));
  return (
    <>
      <p role="status" className="form-feedback">
        {message}
      </p>
      <section className="product-card agenda-overview">
        <h2>Turnos y asistencia</h2>
        <p>
          Zona horaria: {page.timezone}. Las incidencias son un registro
          interno; no afectan futuras reservas.
        </p>
        <form
          className="access-form"
          onSubmit={(event) => {
            event.preventDefault();
            void run(() => refresh());
          }}
        >
          <label>
            Desde
            <input
              aria-label="Desde"
              type="date"
              required
              value={from}
              onChange={(event) => setFrom(event.target.value)}
            />
          </label>
          <label>
            Período
            <select
              aria-label="Período"
              value={days}
              onChange={(event) => setDays(event.target.value)}
            >
              <option value="1">1 día</option>
              <option value="7">7 días</option>
              <option value="31">31 días</option>
            </select>
          </label>
          <label>
            Mostrar
            <select
              aria-label="Mostrar"
              value={String(incidents)}
              onChange={(event) => setIncidents(event.target.value === "true")}
            >
              <option value="false">Todos los turnos</option>
              <option value="true">
                Ausencias y tardanzas mayores a 30 minutos
              </option>
            </select>
          </label>
          <Button variant="outline" disabled={busy}>
            Consultar asistencia
          </Button>
        </form>
        <div className="agenda-list">
          {page.data.map((item) => (
            <article
              className="agenda-entry"
              key={item.id}
              aria-label={`Asistencia de ${item.customer_name}`}
            >
              <div>
                <strong>
                  {time(item.starts_at)} · {item.staff_name}
                </strong>
                <h3>{item.customer_name}</h3>
                <p>{item.service_name}</p>
                <p>
                  {item.appointment_status === "cancelled"
                    ? "Turno cancelado · "
                    : ""}
                  {item.status === "unmarked"
                    ? "Sin registrar"
                    : item.status === "absent"
                      ? "No vino"
                      : item.status === "in_service"
                        ? `En curso · llegó ${time(item.arrived_at!)}`
                        : item.status === "completed"
                          ? `Completado · ${time(item.completed_at ?? item.arrived_at!)}`
                          : `Llegó · ${time(item.arrived_at!)}`}
                </p>
                {item.arrived_at && (
                  <p>
                    {item.late
                      ? "Tardanza mayor a 30 minutos"
                      : `Demora: ${item.delay_minutes} min`}
                  </p>
                )}
                {item.scheduled_start_at !== item.starts_at &&
                  Date.parse(item.scheduled_start_at) !==
                    Date.parse(item.starts_at) && (
                    <p>
                      La asistencia se registró para el horario anterior:{" "}
                      {time(item.scheduled_start_at)}.
                    </p>
                  )}
              </div>
              {item.appointment_status === "confirmed" && (
                <div className="access-form">
                  {item.version === 0 && (
                    <>
                      <Button
                        disabled={busy}
                        onClick={() => void run(() => mark(item, "arrived"))}
                      >
                        Llegó
                      </Button>
                      <Button
                        variant="outline"
                        disabled={
                          busy ||
                          Date.parse(item.starts_at) > Date.parse(page.now)
                        }
                        onClick={() => void run(() => mark(item, "absent"))}
                      >
                        No vino
                      </Button>
                    </>
                  )}
                  {item.status === "arrived" && (
                    <Button
                      disabled={busy}
                      onClick={() => void run(() => mark(item, "in_service"))}
                    >
                      Empezar atención
                    </Button>
                  )}
                  {item.status === "in_service" && (
                    <Button
                      disabled={busy}
                      onClick={() => void run(() => mark(item, "completed"))}
                    >
                      Terminar atención
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() => {
                      setEditing(item.id);
                      setStatus(
                        item.status === "unmarked" ? "arrived" : item.status,
                      );
                      setReason("");
                      setArrival("");
                    }}
                  >
                    {item.version === 0
                      ? "Registrar otra hora"
                      : "Corregir registro"}
                  </Button>
                  {editing === item.id && (
                    <form
                      className="access-form"
                      onSubmit={(event) => {
                        event.preventDefault();
                        void run(() => mark(item, status, true));
                      }}
                    >
                      <label>
                        Estado
                        <select
                          aria-label="Estado de asistencia"
                          value={status}
                          onChange={(event) =>
                            setStatus(
                              event.target.value as AttendanceItem["status"],
                            )
                          }
                        >
                          <option value="arrived">Llegó</option>
                          <option value="in_service">En curso</option>
                          <option value="completed">Completado</option>
                          <option value="absent">No vino</option>
                          <option value="unmarked">Sin registrar</option>
                        </select>
                      </label>
                      {status === "arrived" && (
                        <label>
                          Hora real de llegada (hora de este dispositivo)
                          <input
                            aria-label="Hora real de llegada"
                            type="datetime-local"
                            value={arrival}
                            required={item.version > 0}
                            onChange={(event) => setArrival(event.target.value)}
                          />
                        </label>
                      )}
                      <label>
                        Motivo de la corrección
                        <input
                          aria-label="Motivo de la corrección"
                          required={item.version > 0}
                          maxLength={500}
                          value={reason}
                          onChange={(event) => setReason(event.target.value)}
                        />
                      </label>
                      <Button disabled={busy}>Guardar asistencia</Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={busy}
                        onClick={() => setEditing(null)}
                      >
                        Cerrar corrección
                      </Button>
                    </form>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
        {!page.data.length && <p>No hay registros en este período.</p>}
        {page.page.has_more && (
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => void run(() => refresh(page.page.next_cursor!))}
          >
            Página siguiente de asistencia
          </Button>
        )}
      </section>
    </>
  );
}
