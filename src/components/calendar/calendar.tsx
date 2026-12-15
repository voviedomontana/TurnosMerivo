"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  addDays,
  firstFree,
  longDay,
  weekStart,
  type Interval,
} from "@/modules/calendar/time";
import type {
  CalendarAppointment,
  CalendarBlock,
  CalendarData,
} from "@/modules/calendar/schemas";
import { AppointmentDialog } from "./appointment-dialog";
import { BlockDialog } from "./block-dialog";
import { BookingDialog } from "./booking-dialog";
import { DayGrid } from "./day-grid";
import { DayList } from "./day-list";
import { WalkIn } from "./walk-in";

export type CalendarView = "dia" | "semana" | "lista";
export type Slot = { staffId: string; date: string; minute: number };
const views: { id: CalendarView; label: string }[] = [
  { id: "dia", label: "Día" },
  { id: "semana", label: "Semana" },
  { id: "lista", label: "Lista" },
];
const REFRESH_MS = 60_000;

const busyIntervals = (
  data: CalendarData,
  staffId: string,
  date: string,
): Interval[] => [
  ...data.appointments
    .filter((a) => a.staff_id === staffId && a.date === date)
    .map((a) => ({
      start_minute: a.start_minute,
      end_minute: a.start_minute + a.duration_minutes,
    })),
  ...data.blocks.filter((b) => b.staff_id === staffId && b.date === date),
];

export function Calendar({
  businessId,
  businessName,
  data,
  date,
  view,
  staffId,
  openId,
}: {
  businessId: string;
  businessName: string;
  data: CalendarData;
  date: string;
  view: CalendarView;
  /** Person shown in the week view. */
  staffId: string | null;
  openId?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [booking, setBooking] = useState<Slot | null>(null);
  const [selected, setSelected] = useState<string | null>(openId ?? null);
  const [block, setBlock] = useState<CalendarBlock | null>(null);
  const [notice, setNotice] = useState("");
  const path = `/app/${businessId}`;
  const person = data.staff.find((s) => s.id === staffId) ?? data.staff[0];
  const appointment = data.appointments.find((a) => a.id === selected);
  const week = view === "semana";

  // Bookings made online or by a colleague show up without reloading.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const timer = window.setInterval(refresh, REFRESH_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);

  const href = (next: {
    date?: string;
    view?: CalendarView;
    staff?: string;
  }) => {
    const query = new URLSearchParams({
      fecha: next.date ?? date,
      vista: next.view ?? view,
    });
    const staff = next.staff ?? staffId;
    if (staff) query.set("barbero", staff);
    return `${path}?${query}`;
  };
  const go = (day: string) =>
    startTransition(() => router.push(href({ date: day }), { scroll: false }));

  function newBooking() {
    const day = date < data.today ? data.today : date;
    const people = week && person ? [person] : data.staff;
    // Suggest the first free moment among the people on screen.
    const options = people
      .filter((s) => s.active)
      .map((s) => ({
        staffId: s.id,
        date: day,
        minute: firstFree(
          s.hours[day] ?? [],
          busyIntervals(data, s.id, day),
          s.services[0]?.duration_minutes ?? 30,
          day === data.today ? data.now_minute : 0,
        ),
      }));
    const best = options
      .filter((o): o is Slot => o.minute !== null)
      .sort((a, b) => a.minute - b.minute)[0];
    setNotice("");
    if (best) setBooking(best);
    else if (options[0]) setBooking({ ...options[0], minute: 600 });
  }
  const finished = (message: string) => {
    setBooking(null);
    setSelected(null);
    setBlock(null);
    setNotice(message);
    startTransition(() => router.refresh());
  };
  const open = (item: CalendarAppointment) => {
    setNotice("");
    setSelected(item.id);
  };
  const openBlock = (item: CalendarBlock) => {
    setNotice("");
    setBlock(item);
  };
  const monday = weekStart(date);
  const short = (day: string) => longDay(day).replace(/^\S+ /, "");

  return (
    <section className="cal" aria-label="Calendario de turnos">
      <div className="cal-bar">
        <div className="cal-nav">
          <Link className="cal-today" href={href({ date: data.today })}>
            Hoy
          </Link>
          <button
            type="button"
            aria-label={week ? "Semana anterior" : "Día anterior"}
            onClick={() => go(addDays(date, week ? -7 : -1))}
          >
            <ChevronLeft aria-hidden />
          </button>
          <button
            type="button"
            aria-label={week ? "Semana siguiente" : "Día siguiente"}
            onClick={() => go(addDays(date, week ? 7 : 1))}
          >
            <ChevronRight aria-hidden />
          </button>
          <input
            type="date"
            aria-label="Ir a una fecha"
            value={date}
            onChange={(event) => event.target.value && go(event.target.value)}
          />
        </div>
        <h1>
          {week
            ? `${short(monday)} al ${short(addDays(monday, 6))}`
            : longDay(date)}
        </h1>
        <div className="cal-tools">
          <nav className="segmented" aria-label="Vista">
            {views
              .filter((v) => data.can_manage || v.id !== "dia")
              .map((v) => (
                <Link
                  key={v.id}
                  href={href({ view: v.id })}
                  aria-current={view === v.id ? "page" : undefined}
                  scroll={false}
                >
                  {v.label}
                </Link>
              ))}
          </nav>
          {person && date === data.today && (
            <WalkIn businessId={businessId} data={data} onDone={finished} />
          )}
          {person && (
            <Button size="sm" onClick={newBooking}>
              <Plus aria-hidden /> Nuevo turno
            </Button>
          )}
        </div>
      </div>
      {week && data.staff.length > 1 && (
        <nav className="segmented cal-people" aria-label="Barbero">
          {data.staff.map((s) => (
            <Link
              key={s.id}
              href={href({ staff: s.id })}
              aria-current={s.id === person?.id ? "page" : undefined}
              scroll={false}
            >
              {s.name}
            </Link>
          ))}
        </nav>
      )}
      <p className="cal-notice" role="status">
        {notice}
      </p>
      <div className="cal-content" data-pending={pending ? "" : undefined}>
        {!person ? (
          <div className="product-card empty-state">
            <h2>Todavía no hay barberos</h2>
            <p>
              {data.can_manage
                ? "Agregá al equipo para empezar a agendar turnos."
                : "Tu usuario todavía no tiene un perfil de barbero. Pedile al administrador que lo vincule."}
            </p>
            {data.can_manage && (
              <Link href={`${path}/profesionales`}>Agregar barberos →</Link>
            )}
          </div>
        ) : view === "lista" ? (
          <DayList
            data={data}
            date={date}
            businessId={businessId}
            dayHref={(day) => href({ date: day })}
            onOpen={open}
            onBlock={openBlock}
            onDone={finished}
          />
        ) : (
          <DayGrid
            data={data}
            columns={
              week
                ? Array.from({ length: 7 }, (_, i) => ({
                    staff: person,
                    date: addDays(monday, i),
                  }))
                : data.staff.map((staff) => ({ staff, date }))
            }
            byDay={week}
            onPick={(slot) => {
              setNotice("");
              setBooking(slot);
            }}
            onOpen={open}
            onBlock={openBlock}
          />
        )}
      </div>
      {booking && (
        <BookingDialog
          businessId={businessId}
          data={data}
          slot={booking}
          onClose={() => setBooking(null)}
          onDone={finished}
        />
      )}
      {block && (
        <BlockDialog
          businessId={businessId}
          data={data}
          block={block}
          onClose={() => setBlock(null)}
          onDone={finished}
        />
      )}
      {appointment && (
        <AppointmentDialog
          key={appointment.id}
          businessId={businessId}
          businessName={businessName}
          data={data}
          appointment={appointment}
          onClose={() => setSelected(null)}
          onDone={finished}
        />
      )}
    </section>
  );
}
