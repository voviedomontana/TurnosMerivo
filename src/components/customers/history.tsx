"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  customerHistory,
  type CustomerHistory as History,
  type CustomerHistoryItem,
} from "@/modules/customers/history";

const ATTENDANCE: Record<CustomerHistoryItem["attendance"], string> = {
  unmarked: "Sin registrar",
  arrived: "Llegó",
  in_service: "En curso",
  completed: "Completado",
  absent: "No vino",
};

// Read-only history inside the customer record. Figures come from the frozen
// price and service of each appointment, never from the current catalog.
export function CustomerHistory({
  businessId,
  customerId,
}: {
  businessId: string;
  customerId: string;
}) {
  const url = `/api/v1/businesses/${businessId}/customers/${customerId}/history`;
  const [history, setHistory] = useState<History | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function fetchPage(cursor?: string) {
    const response = await fetch(
      cursor ? `${url}?cursor=${encodeURIComponent(cursor)}` : url,
      { cache: "no-store" },
    );
    const body: unknown = await response.json();
    if (!response.ok)
      throw new Error(
        (body as { title?: string }).title ?? "No pudimos cargar el historial.",
      );
    return customerHistory.parse(body);
  }

  useEffect(() => {
    let stale = false;
    fetchPage()
      .then((page) => {
        if (!stale) setHistory(page);
      })
      .catch((reason: unknown) => {
        if (!stale)
          setError(
            reason instanceof Error
              ? reason.message
              : "No pudimos cargar el historial.",
          );
      });
    return () => {
      stale = true;
    };
    // fetchPage only depends on url.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  async function more() {
    if (!history?.page.next_cursor) return;
    setBusy(true);
    try {
      const page = await fetchPage(history.page.next_cursor);
      setHistory({ ...page, data: [...history.data, ...page.data] });
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "No pudimos cargar el historial.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (error)
    return (
      <p className="form-feedback" role="status">
        {error}
      </p>
    );
  if (!history)
    return (
      <p className="field-hint" role="status">
        Cargando historial…
      </p>
    );
  const zone = history.timezone;
  const date = (value: string) =>
    new Intl.DateTimeFormat("es-AR", {
      timeZone: zone,
      dateStyle: "medium",
    }).format(new Date(value));
  const dateTime = (value: string) =>
    new Intl.DateTimeFormat("es-AR", {
      timeZone: zone,
      dateStyle: "short",
      timeStyle: "short",
      hourCycle: "h23",
    }).format(new Date(value));
  const money = (cents: number) =>
    new Intl.NumberFormat("es-AR", {
      style: "currency",
      currency: "ARS",
      maximumFractionDigits: 0,
    }).format(cents / 100);
  const { summary } = history;
  const past = (value: string) => Date.parse(value) <= Date.parse(history.now);
  return (
    <section className="customer-history" aria-label="Historial del cliente">
      <h3>Historial</h3>
      <dl className="day-stats">
        <div>
          <dt>Visitas</dt>
          <dd>{summary.visits}</dd>
        </div>
        <div>
          <dt>No vino</dt>
          <dd>{summary.absent}</dd>
        </div>
        <div>
          <dt>Cancelados</dt>
          <dd>{summary.cancelled}</dd>
        </div>
        <div>
          <dt>Gastado estimado</dt>
          <dd>{money(summary.spent_cents)}</dd>
        </div>
      </dl>
      <ul className="customer-history-facts">
        {summary.last_visit_at && (
          <li>Última visita: {date(summary.last_visit_at)}</li>
        )}
        {summary.first_visit_at && (
          <li>Cliente desde: {date(summary.first_visit_at)}</li>
        )}
        {summary.top_service && <li>Suele pedir: {summary.top_service}</li>}
        {summary.top_staff && <li>Suele atenderse con: {summary.top_staff}</li>}
        {summary.next && (
          <li>
            Próximo turno: {dateTime(summary.next.starts_at)} ·{" "}
            {summary.next.service_name} con {summary.next.staff_name}
          </li>
        )}
      </ul>
      {history.data.length ? (
        <ol className="customer-history-list">
          {history.data.map((item) => (
            <li
              key={item.id}
              className={
                item.status === "cancelled" ? "agenda-entry-cancelled" : ""
              }
            >
              <strong>{dateTime(item.starts_at)}</strong>
              <span>
                {item.service_name} · {item.staff_name} ·{" "}
                {money(item.price_cents)}
              </span>
              <span className="manage-chip">
                {item.status === "cancelled"
                  ? "Cancelado"
                  : past(item.starts_at)
                    ? ATTENDANCE[item.attendance]
                    : "Próximo"}
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p>Todavía no tiene turnos.</p>
      )}
      {history.page.has_more && (
        <Button variant="outline" disabled={busy} onClick={() => void more()}>
          Ver turnos anteriores
        </Button>
      )}
      <p className="field-hint">
        Visitas cuenta turnos pasados confirmados sin ausencia; el gasto es
        estimado con el precio fijado en cada turno, no un registro de cobros.
      </p>
    </section>
  );
}
