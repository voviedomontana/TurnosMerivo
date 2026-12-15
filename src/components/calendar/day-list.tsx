"use client";
import Link from "next/link";
import { Ban } from "lucide-react";
import { dateRange, shortDay, toTime } from "@/modules/calendar/time";
import type {
  CalendarAppointment,
  CalendarBlock,
  CalendarData,
} from "@/modules/calendar/schemas";
import { VisitButtons } from "./visit-buttons";

/** The simplest view: pick a day, see who comes, mark attendance. */
export function DayList({
  data,
  date,
  businessId,
  dayHref,
  onOpen,
  onBlock,
  onDone,
}: {
  data: CalendarData;
  date: string;
  businessId: string;
  dayHref: (date: string) => string;
  onOpen: (appointment: CalendarAppointment) => void;
  onBlock: (block: CalendarBlock) => void;
  onDone: (message: string) => void;
}) {
  const items = data.appointments.filter((a) => a.date === date);
  const blocks = data.blocks.filter((b) => b.date === date);
  const next =
    date === data.today
      ? items.find(
          (a) =>
            a.visit === "pending" &&
            a.start_minute + a.duration_minutes > data.now_minute,
        )
      : undefined;
  return (
    <>
      <nav className="list-days" aria-label="Días de la semana">
        {dateRange(data.from, data.days).map((day) => {
          const { weekday, day: number } = shortDay(day);
          const count = data.appointments.filter((a) => a.date === day).length;
          return (
            <Link
              key={day}
              href={dayHref(day)}
              scroll={false}
              aria-current={day === date ? "date" : undefined}
              data-today={day === data.today ? "" : undefined}
              aria-label={`${weekday} ${number}: ${count} ${count === 1 ? "turno" : "turnos"}`}
            >
              <span>{weekday}</span>
              <strong>{number}</strong>
              <small>{count || "–"}</small>
            </Link>
          );
        })}
      </nav>
      {blocks.length > 0 && (
        <ul className="list-blocks" aria-label="Horarios bloqueados">
          {blocks.map((b) => (
            <li key={`${b.id}${b.staff_id}`}>
              <button type="button" onClick={() => onBlock(b)}>
                <Ban aria-hidden /> Bloqueado {toTime(b.start_minute)} a{" "}
                {toTime(b.end_minute)}
                {data.can_manage &&
                  ` · ${data.staff.find((s) => s.id === b.staff_id)?.name}`}
              </button>
            </li>
          ))}
        </ul>
      )}
      {items.length ? (
        <ul className="list-items">
          {items.map((a) => (
            <li
              key={a.id}
              data-visit={a.visit}
              data-next={a === next ? "" : undefined}
            >
              <button
                type="button"
                className="list-open"
                onClick={() => onOpen(a)}
                aria-label={`Ver turno de ${a.customer_name}, ${toTime(a.start_minute)}`}
              >
                <time>{toTime(a.start_minute)}</time>
                <span>
                  <strong>{a.customer_name}</strong>
                  <span>
                    {a.service_name} · {a.duration_minutes} min
                    {data.can_manage &&
                      ` · ${data.staff.find((s) => s.id === a.staff_id)?.name}`}
                  </span>
                </span>
              </button>
              <VisitButtons
                businessId={businessId}
                data={data}
                appointment={a}
                onDone={onDone}
              />
            </li>
          ))}
        </ul>
      ) : (
        <div className="product-card empty-state">
          <h2>Sin turnos este día</h2>
          <p>Tocá «Nuevo turno» para agendar a un cliente.</p>
        </div>
      )}
    </>
  );
}
