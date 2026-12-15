"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CalendarPlus, CalendarX, Repeat } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  noticePage,
  type NoticePage,
  type StaffNotice,
} from "@/modules/notices/schemas";
import { NOTICES_READ_EVENT } from "./events";

const TITLES: Record<StaffNotice["event_type"], string> = {
  created: "Turno nuevo",
  rescheduled: "Turno reprogramado",
  cancelled: "Turno cancelado",
};
const ICONS = {
  created: CalendarPlus,
  rescheduled: Repeat,
  cancelled: CalendarX,
};

const localDate = (instant: string, zone: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(
    new Date(instant),
  );

export function NoticesFeed({
  businessId,
  initial,
}: {
  businessId: string;
  initial: NoticePage;
}) {
  const base = `/api/v1/businesses/${businessId}/notices`;
  const [items, setItems] = useState(initial.data);
  const [page, setPage] = useState(initial.page);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const marked = useRef(false);

  // Opening the feed marks what is on screen as seen; the dots stay visible
  // until the next visit so the person can still tell what was new.
  useEffect(() => {
    const newest = initial.data[0];
    if (marked.current || !newest?.unread) return;
    marked.current = true;
    void fetch(`${base}/read`, {
      method: "POST",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ until: newest.created_at }),
    })
      .then((response) => {
        if (response.ok) window.dispatchEvent(new Event(NOTICES_READ_EVENT));
      })
      .catch(() => undefined);
  }, [base, initial.data]);

  async function more() {
    if (!page.next_cursor) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(
        `${base}?${new URLSearchParams({ cursor: page.next_cursor })}`,
        { cache: "no-store" },
      );
      const value: unknown = await response.json();
      if (!response.ok) {
        const problem = z.object({ title: z.string() }).safeParse(value);
        throw Error(
          problem.success ? problem.data.title : "No pudimos cargar avisos.",
        );
      }
      const next = noticePage.parse(value);
      setItems((current) => [...current, ...next.data]);
      setPage(next.page);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "No pudimos cargar avisos.",
      );
    } finally {
      setBusy(false);
    }
  }

  const zone = initial.timezone;
  const slot = (value: string) =>
    new Intl.DateTimeFormat("es-AR", {
      timeZone: zone,
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(new Date(value));
  const ago = (value: string) => {
    const minutes = Math.max(
      0,
      Math.round((Date.parse(initial.now) - Date.parse(value)) / 60000),
    );
    if (minutes < 1) return "Recién";
    if (minutes < 60) return `Hace ${minutes} min`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `Hace ${hours} h`;
    const days = Math.round(hours / 24);
    return days === 1 ? "Hace 1 día" : `Hace ${days} días`;
  };

  return (
    <section className="notices" aria-label="Avisos">
      {message && <p className="booking-feedback">{message}</p>}
      {items.length ? (
        <ul className="notice-list">
          {items.map((n) => {
            const Icon = ICONS[n.event_type];
            return (
              <li
                key={n.id}
                className={`notice notice-${n.event_type}${n.unread ? " notice-unread" : ""}`}
              >
                <span className="notice-icon" aria-hidden="true">
                  <Icon />
                </span>
                <div className="notice-body">
                  <p className="notice-head">
                    <strong>{TITLES[n.event_type]}</strong>
                    {n.unread && <span className="notice-new">Nuevo</span>}
                    <span className="notice-origin">
                      {n.origin === "public" ? "Reserva online" : "Equipo"}
                    </span>
                  </p>
                  <p className="notice-who">
                    {n.customer_name} · {n.service_name} con {n.staff_name}
                  </p>
                  <p className="notice-when">
                    {n.previous_starts_at && (
                      <>
                        <s>{slot(n.previous_starts_at)}</s> →{" "}
                      </>
                    )}
                    {slot(n.starts_at)}
                  </p>
                  <p className="notice-ago">
                    <time dateTime={n.created_at}>{ago(n.created_at)}</time>
                    {n.event_type !== "cancelled" && (
                      <>
                        {" · "}
                        <Link
                          href={`/app/${businessId}?fecha=${localDate(n.starts_at, zone)}&turno=${n.appointment_id}`}
                        >
                          Ver turno
                        </Link>
                      </>
                    )}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="product-card notice-empty">
          <h2>No hay avisos por ahora</h2>
          <p>
            Cuando entre, se reprograme o se cancele un turno, lo vas a ver acá.
          </p>
        </div>
      )}
      {page.has_more && (
        <Button variant="outline" disabled={busy} onClick={() => void more()}>
          Ver avisos anteriores
        </Button>
      )}
    </section>
  );
}
