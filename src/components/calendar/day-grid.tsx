"use client";
import { useEffect, useRef } from "react";
import { Check, X } from "lucide-react";
import {
  closedIntervals,
  shortDay,
  toTime,
  visibleRange,
} from "@/modules/calendar/time";
import type {
  CalendarAppointment,
  CalendarBlock,
  CalendarData,
  CalendarStaff,
} from "@/modules/calendar/schemas";
import type { Slot } from "./calendar";

type Column = { staff: CalendarStaff; date: string };
const STEP = 15;

/** Google Calendar style grid: one column per barber, or per day of a week. */
export function DayGrid({
  data,
  columns,
  byDay,
  onPick,
  onOpen,
  onBlock,
}: {
  data: CalendarData;
  columns: Column[];
  byDay: boolean;
  onPick: (slot: Slot) => void;
  onOpen: (appointment: CalendarAppointment) => void;
  onBlock: (block: CalendarBlock) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const items = columns.map(({ staff, date }) =>
    data.appointments.filter((a) => a.staff_id === staff.id && a.date === date),
  );
  const range = visibleRange([
    ...columns.flatMap(({ staff, date }) => staff.hours[date] ?? []),
    ...items.flat().map((a) => ({
      start_minute: a.start_minute,
      end_minute: Math.min(1440, a.start_minute + a.duration_minutes),
    })),
  ]);
  const first = range.start_minute;
  const total = range.end_minute - first;
  const hours = Array.from(
    { length: Math.ceil(total / 60) },
    (_, i) => first + i * 60,
  );
  const place = (start: number, end: number) => ({
    top: `calc(var(--minute) * ${Math.max(0, start - first)})`,
    height: `calc(var(--minute) * ${Math.min(end, range.end_minute) - Math.max(start, first)})`,
  });
  /** Slot under the pointer, snapped to a quarter of an hour. */
  const minuteAt = (target: HTMLElement, y: number) => {
    const box = target.getBoundingClientRect();
    const raw = first + ((y - box.top) / box.height) * total;
    return Math.max(first, Math.floor(raw / STEP) * STEP);
  };
  const now = columns.some((c) => c.date === data.today)
    ? (data.now_minute - 60 - first) / total
    : 0;

  // Open on the current hour, once per visit to a set of days.
  const view = `${columns[0]?.date}${columns.length}${byDay}`;
  useEffect(() => {
    const box = scroller.current;
    if (box) box.scrollTop = Math.max(0, now) * box.scrollHeight;
    // Data refreshes must not move the person's scroll position.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  return (
    <div
      className="grid-scroll"
      ref={scroller}
      role="region"
      aria-label="Grilla de horarios"
      tabIndex={0}
    >
      <div
        className="cal-grid"
        style={{ "--columns": columns.length } as React.CSSProperties}
      >
        <div className="grid-corner" />
        {columns.map(({ staff, date }, index) => {
          const { weekday, day } = shortDay(date);
          const count = items[index].length;
          return (
            <div
              className="grid-head"
              key={`${staff.id}${date}`}
              data-today={byDay && date === data.today ? "" : undefined}
            >
              {byDay ? (
                <>
                  <span>{weekday}</span>
                  <strong>{day}</strong>
                </>
              ) : (
                <strong>{staff.name}</strong>
              )}
              <small>{count === 1 ? "1 turno" : `${count} turnos`}</small>
            </div>
          );
        })}
        <div
          className="grid-hours"
          style={{ height: `calc(var(--minute) * ${total})` }}
          aria-hidden="true"
        >
          {hours.map((hour) => (
            <span key={hour} style={place(hour, hour + 60)}>
              {toTime(hour)}
            </span>
          ))}
        </div>
        {columns.map(({ staff, date }, index) => {
          const where = byDay
            ? `${shortDay(date).weekday} ${shortDay(date).day}`
            : staff.name;
          const open = staff.hours[date] ?? [];
          return (
            <div
              className="grid-column"
              key={`${staff.id}${date}`}
              role="group"
              aria-label={`Turnos de ${where}`}
              data-hue={data.staff.indexOf(staff) % 6}
            >
              {closedIntervals(open, range).map((c) => (
                <div
                  key={c.start_minute}
                  className="grid-closed"
                  style={place(c.start_minute, c.end_minute)}
                />
              ))}
              {staff.active && date >= data.today && (
                <button
                  type="button"
                  className="grid-free"
                  aria-label={`Agendar con ${staff.name}${byDay ? `, ${where}` : ""}`}
                  onMouseMove={(event) => {
                    const free = event.currentTarget;
                    const minute = minuteAt(free, event.clientY);
                    free.dataset.time = toTime(minute);
                    free.style.setProperty("--at", String(minute - first));
                  }}
                  onClick={(event) =>
                    onPick({
                      staffId: staff.id,
                      date,
                      // Keyboard activation has no pointer position.
                      minute:
                        event.detail === 0
                          ? (open[0]?.start_minute ?? first)
                          : minuteAt(event.currentTarget, event.clientY),
                    })
                  }
                />
              )}
              {data.blocks
                .filter(
                  (b) =>
                    b.staff_id === staff.id &&
                    b.date === date &&
                    b.end_minute > first &&
                    b.start_minute < range.end_minute,
                )
                .map((b) => (
                  <button
                    type="button"
                    key={b.id}
                    className="grid-closed grid-block"
                    style={place(b.start_minute, b.end_minute)}
                    aria-label={`Bloqueado de ${toTime(b.start_minute)} a ${toTime(b.end_minute)}, ${where}`}
                    onClick={() => onBlock(b)}
                  >
                    Bloqueado
                  </button>
                ))}
              {items[index].map((a) => (
                <button
                  type="button"
                  key={a.id}
                  className="grid-item"
                  data-visit={a.visit}
                  data-short={a.duration_minutes < 30 ? "" : undefined}
                  style={place(
                    a.start_minute,
                    a.start_minute + a.duration_minutes,
                  )}
                  aria-label={`${toTime(a.start_minute)} ${a.customer_name}, ${a.service_name}${a.visit === "attended" ? ", asistió" : a.visit === "absent" ? ", no asistió" : ""}`}
                  onClick={() => onOpen(a)}
                >
                  <strong>
                    {a.visit === "attended" && <Check aria-hidden />}
                    {a.visit === "absent" && <X aria-hidden />}
                    {a.customer_name}
                  </strong>
                  <span>
                    {toTime(a.start_minute)} · {a.service_name}
                    {a.late_minutes ? ` · ${a.late_minutes} min tarde` : ""}
                  </span>
                </button>
              ))}
              {date === data.today &&
                data.now_minute >= first &&
                data.now_minute <= range.end_minute && (
                  <div
                    className="grid-now"
                    aria-hidden="true"
                    style={{
                      top: `calc(var(--minute) * ${data.now_minute - first})`,
                    }}
                  />
                )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
