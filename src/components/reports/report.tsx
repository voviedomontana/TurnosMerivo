import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DayStats } from "@/components/appointments/day-view";
import { shortDay } from "@/components/appointments/day-view-helpers";
import type { BusinessReport as Report } from "@/modules/reports/schemas";
import {
  addDays,
  durationLabel,
  moneyLabel,
  occupancy,
  periodEnd,
} from "@/modules/reports/format";

const percent = (value: number | null) =>
  value === null ? "Sin horario" : `${value}%`;

// Server-rendered: every control is a link or a GET form, so the report works
// without client JavaScript and its URL can be shared inside the team.
export function BusinessReportView({
  report,
  base,
}: {
  report: Report;
  base: string;
}) {
  const { totals } = report;
  const href = (from: string, days: number) =>
    `${base}?from=${from}&days=${days}`;
  const end = periodEnd(report.from, report.days);
  const label = (date: string) => {
    const { weekday, day } = shortDay(date);
    return `${weekday} ${day}`;
  };
  const maxDay = Math.max(1, ...report.by_day.map((d) => d.confirmed));
  return (
    <section className="product-card report" aria-label="Reporte del período">
      <form className="access-form report-filter" method="get" action={base}>
        <label>
          Desde
          <input
            aria-label="Desde"
            type="date"
            name="from"
            required
            defaultValue={report.from}
          />
        </label>
        <label>
          Período
          <select
            aria-label="Período"
            name="days"
            defaultValue={String(report.days)}
          >
            <option value="1">1 día</option>
            <option value="7">7 días</option>
            <option value="31">31 días</option>
          </select>
        </label>
        <Button variant="outline" type="submit">
          Ver reporte
        </Button>
      </form>
      <nav className="report-nav" aria-label="Cambiar período">
        <Link href={href(addDays(report.from, -report.days), report.days)}>
          ← Anterior
        </Link>
        <p>
          {report.days === 1
            ? label(report.from)
            : `${label(report.from)} al ${label(end)}`}
        </p>
        <Link href={href(addDays(report.from, report.days), report.days)}>
          Siguiente →
        </Link>
      </nav>
      <DayStats
        items={[
          { label: "Turnos confirmados", value: String(totals.confirmed) },
          {
            label: "Facturación estimada",
            value: moneyLabel(totals.estimated_cents),
          },
          {
            label: "Ocupación",
            value: percent(
              occupancy(totals.booked_minutes, totals.available_minutes),
            ),
          },
          { label: "Completados", value: String(totals.completed) },
          { label: "No vinieron", value: String(totals.absent) },
          { label: "Cancelados", value: String(totals.cancelled) },
          { label: "Reservas online", value: String(totals.online) },
        ]}
      />
      <p className="field-hint">
        La facturación estimada suma el precio fijado en cada turno confirmado,
        sin contar ausencias; no es un registro de cobros. Completados suman{" "}
        {moneyLabel(totals.completed_cents)} y las ausencias dejaron afuera{" "}
        {moneyLabel(totals.absent_cents)}. Ocupación:{" "}
        {durationLabel(totals.booked_minutes)} reservadas de{" "}
        {durationLabel(totals.available_minutes)} de horario laboral.
      </p>

      {report.days > 1 && (
        <section aria-labelledby="report-days">
          <h2 id="report-days">Por día</h2>
          <ul className="report-days">
            {report.by_day.map((day) => (
              <li key={day.date}>
                <Link
                  href={href(day.date, 1)}
                  aria-label={`Ver ${label(day.date)}: ${day.confirmed} ${day.confirmed === 1 ? "turno" : "turnos"}, ${moneyLabel(day.estimated_cents)}`}
                >
                  <span className="report-day-label">{label(day.date)}</span>
                  <span className="report-day-track" aria-hidden="true">
                    <span
                      className="report-day-fill"
                      style={{ width: `${(day.confirmed / maxDay) * 100}%` }}
                    />
                  </span>
                  <span className="report-day-count">{day.confirmed}</span>
                  <span className="report-day-money">
                    {moneyLabel(day.estimated_cents)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="report-staff">
        <h2 id="report-staff">Por profesional</h2>
        {report.by_staff.length ? (
          <div
            className="report-table-wrap"
            tabIndex={0}
            role="region"
            aria-label="Tabla por profesional"
          >
            <table className="report-table">
              <thead>
                <tr>
                  <th scope="col">Profesional</th>
                  <th scope="col">Turnos</th>
                  <th scope="col">Completados</th>
                  <th scope="col">No vinieron</th>
                  <th scope="col">Facturación</th>
                  <th scope="col">Ocupación</th>
                </tr>
              </thead>
              <tbody>
                {report.by_staff.map((s) => (
                  <tr key={s.id}>
                    <th scope="row">{s.name}</th>
                    <td>{s.confirmed}</td>
                    <td>{s.completed}</td>
                    <td>{s.absent}</td>
                    <td>{moneyLabel(s.estimated_cents)}</td>
                    <td>
                      {percent(
                        occupancy(s.booked_minutes, s.available_minutes),
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>No hay profesionales activos.</p>
        )}
      </section>

      <section aria-labelledby="report-services">
        <h2 id="report-services">Servicios más pedidos</h2>
        {report.by_service.length ? (
          <div
            className="report-table-wrap"
            tabIndex={0}
            role="region"
            aria-label="Tabla de servicios"
          >
            <table className="report-table">
              <thead>
                <tr>
                  <th scope="col">Servicio</th>
                  <th scope="col">Turnos</th>
                  <th scope="col">Facturación</th>
                </tr>
              </thead>
              <tbody>
                {report.by_service.map((s) => (
                  <tr key={s.name}>
                    <th scope="row">{s.name}</th>
                    <td>{s.confirmed}</td>
                    <td>{moneyLabel(s.estimated_cents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>No hay turnos confirmados en este período.</p>
        )}
      </section>
    </section>
  );
}
