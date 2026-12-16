"use client";
import { useState, useTransition } from "react";
import { Check, Flag, Undo2, X } from "lucide-react";
import { visitAction } from "@/modules/calendar/actions";
import { toTime } from "@/modules/calendar/time";
import { durationLabel } from "@/modules/reports/format";
import type {
  CalendarAppointment,
  CalendarData,
} from "@/modules/calendar/schemas";

const clock = (instant: string, timezone: string) =>
  new Intl.DateTimeFormat("es-AR", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(instant));

/**
 * One tap stores the current date and time: arrival first, then the finish,
 * which records how long the service really took. Correcting the arrival time is
 * optional, for when it is marked after the fact.
 */
export function VisitButtons({
  businessId,
  data,
  appointment: a,
  onDone,
}: {
  businessId: string;
  data: CalendarData;
  appointment: CalendarAppointment;
  onDone: (message: string) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const { timezone } = data;
  if (a.date > data.today)
    return (
      <p className="visit-hint">La asistencia se marca el día del turno.</p>
    );
  const arrived = a.arrived_at ? clock(a.arrived_at, timezone) : "";
  const mark = (
    visit: "attended" | "finished" | "reopened" | "absent" | "pending",
    time?: string,
  ) =>
    startTransition(async () => {
      const result = await visitAction({
        businessId,
        id: a.id,
        visit,
        arrival: time ? { local: `${a.date}T${time}`, timezone } : null,
      });
      if (!result.ok) return setError(result.message);
      setError("");
      setEditing(false);
      onDone(
        visit === "attended"
          ? `${a.customer_name}: asistió.`
          : visit === "finished"
            ? `${a.customer_name}: servicio finalizado.`
            : visit === "absent"
              ? `${a.customer_name}: no asistió.`
              : "Marca deshecha.",
      );
    });
  return (
    <div className="visit" aria-busy={pending}>
      {a.visit === "pending" ? (
        <>
          <button
            type="button"
            className="visit-yes"
            disabled={pending}
            // "Now" means nothing for a past day: assume on time, then correct.
            onClick={() =>
              mark(
                "attended",
                a.date < data.today ? toTime(a.start_minute) : undefined,
              )
            }
          >
            <Check aria-hidden /> Asistió
          </button>
          <button
            type="button"
            className="visit-no"
            disabled={pending}
            onClick={() => mark("absent")}
          >
            <X aria-hidden /> No asistió
          </button>
        </>
      ) : (
        <>
          <p className="visit-result">
            <strong>{a.visit === "attended" ? "Asistió" : "No asistió"}</strong>
            {a.visit === "attended"
              ? arrived &&
                ` · llegó ${arrived} · ${a.late_minutes ? `${a.late_minutes} min tarde` : "a tiempo"}`
              : a.marked_at && ` · marcado ${clock(a.marked_at, timezone)}`}
            {a.finished_at && (
              <span className="visit-finish">
                <strong>Finalizó</strong> {clock(a.finished_at, timezone)}
                {a.service_minutes !== null &&
                  ` · tardó ${durationLabel(a.service_minutes)}`}
              </span>
            )}
          </p>
          {a.can_finish && !editing && (
            <button
              type="button"
              className="visit-yes"
              disabled={pending}
              onClick={() => mark("finished")}
            >
              <Flag aria-hidden /> Finalizó
            </button>
          )}
          {a.visit === "attended" && !a.finished_at && !editing && (
            <button
              type="button"
              className="visit-link"
              onClick={() => setEditing(true)}
            >
              Corregir hora
            </button>
          )}
          <button
            type="button"
            className="visit-link"
            disabled={pending}
            // Undoing a finish goes back one step and keeps the arrival time.
            onClick={() => mark(a.finished_at ? "reopened" : "pending")}
          >
            <Undo2 aria-hidden /> Deshacer
          </button>
        </>
      )}
      {editing && a.visit === "attended" && (
        <form
          className="visit-edit"
          onSubmit={(event) => {
            event.preventDefault();
            const time = new FormData(event.currentTarget).get("time");
            if (typeof time === "string" && time) mark("attended", time);
          }}
        >
          <label>
            Hora de llegada
            <input type="time" name="time" required defaultValue={arrived} />
          </label>
          <button type="submit" className="visit-yes" disabled={pending}>
            Guardar
          </button>
        </form>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
