"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  approvalAction,
  decideHoursAction,
  saveHoursAction,
} from "@/modules/hours/actions";
import { intervalsLabel, longDay } from "@/modules/calendar/time";
import type { ActionResult } from "@/modules/calendar/messages";
import type {
  HoursChange,
  HoursOverview,
  HoursRequest,
} from "@/modules/hours/schemas";
import { WEEKDAYS } from "@/modules/hours/week";
import { SpecialForm } from "./special-form";
import { WeekEditor } from "./week-editor";

const SHOP = "shop";
const localMoment = (value: string) =>
  `${longDay(value.slice(0, 10))}, ${value.slice(11)}`;

function Change({ request: r }: { request: HoursRequest }) {
  if (r.kind === "week")
    return (
      <ul className="request-week">
        {WEEKDAYS.map((name, index) => (
          <li key={name}>
            <span>{name}</span>{" "}
            {intervalsLabel(
              r.data.intervals.filter((i) => i.weekday === index + 1),
            )}
          </li>
        ))}
      </ul>
    );
  const text =
    r.kind === "day"
      ? `${longDay(r.data.date)}: ${intervalsLabel(r.data.intervals).toLowerCase()}`
      : r.kind === "day_clear"
        ? `${longDay(r.data.date)}: volver al horario habitual`
        : r.kind === "block"
          ? `Bloquear el ${longDay(r.data.date)}, ${intervalsLabel([r.data])}`
          : `Quitar el bloqueo${r.block_start ? ` del ${localMoment(r.block_start)}` : ""}`;
  return <p>{text}</p>;
}
const statusLabel = {
  pending: "Esperando aprobación",
  approved: "Aprobado",
  rejected: "Rechazado",
};

export function HoursScreen({
  businessId,
  data,
}: {
  businessId: string;
  data: HoursOverview;
}) {
  const router = useRouter();
  const manager = data.can_manage;
  const [target, setTarget] = useState(data.staff[0]?.id ?? SHOP);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string }>();
  const [pending, startTransition] = useTransition();
  const run = (work: () => Promise<ActionResult>) =>
    startTransition(async () => {
      const result = await work();
      setFeedback(
        result.message ? { ok: result.ok, message: result.message } : undefined,
      );
      if (result.ok) router.refresh();
    });
  const person = data.staff.find((s) => s.id === target);
  const staffId = person?.id ?? null;
  const save = (change: HoursChange) =>
    run(() => saveHoursAction(businessId, staffId, change));
  const fail = (message: string) => setFeedback({ ok: false, message });
  const asks = !manager && data.approval_required;
  const waiting = data.requests.filter((r) => r.status === "pending");
  const decided = data.requests.filter((r) => r.status !== "pending");
  const days = data.days.filter((d) => d.staff_id === staffId);
  const blocks = data.blocks.filter((b) => b.staff_id === staffId);

  return (
    <>
      {waiting.length > 0 && (
        <section className="product-card requests" aria-label="Pedidos">
          <h2>{manager ? "Cambios para aprobar" : "Tus cambios en espera"}</h2>
          {waiting.map((r) => (
            <article key={r.id}>
              <div>
                {manager && <h3>{r.staff_name}</h3>}
                <p className="field-hint">
                  {r.kind === "week"
                    ? "Nuevo horario semanal"
                    : "Cambio puntual"}
                </p>
                <Change request={r} />
              </div>
              <div className="modal-actions">
                {manager && (
                  <Button
                    size="sm"
                    disabled={pending}
                    onClick={() =>
                      run(() => decideHoursAction(businessId, r.id, true))
                    }
                  >
                    Aprobar
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  disabled={pending}
                  onClick={() =>
                    run(() => decideHoursAction(businessId, r.id, false))
                  }
                >
                  {manager ? "Rechazar" : "Retirar pedido"}
                </Button>
              </div>
            </article>
          ))}
        </section>
      )}
      <p
        className={feedback && !feedback.ok ? "form-error" : "cal-notice"}
        role="status"
      >
        {feedback?.message}
      </p>
      {manager && (
        <div className="hours-bar">
          <nav className="segmented" aria-label="De quién es el horario">
            {[...data.staff, { id: SHOP, name: "Toda la barbería" }].map(
              (s) => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={s.id === target}
                  onClick={() => {
                    setTarget(s.id);
                    setFeedback(undefined);
                  }}
                >
                  {s.name}
                </button>
              ),
            )}
          </nav>
          <label className="check-label">
            <input
              type="checkbox"
              checked={data.approval_required}
              disabled={pending}
              onChange={(e) => {
                const required = e.target.checked;
                run(() => approvalAction(businessId, required));
              }}
            />
            Los cambios de los barberos necesitan mi aprobación
          </label>
        </div>
      )}
      {!manager && !person ? (
        <div className="product-card empty-state">
          <h2>Todavía no tenés un perfil de barbero</h2>
          <p>Pedile al administrador que vincule tu usuario.</p>
        </div>
      ) : (
        <div className="members-layout">
          {person ? (
            <section className="product-card">
              <h2>Semana habitual</h2>
              <p className="field-hint">
                {asks
                  ? "Cambiá lo que necesites y enviálo. Se aplica cuando lo aprueba el administrador."
                  : "Se aplica desde hoy. Los turnos ya agendados no se borran."}
              </p>
              <WeekEditor
                key={`${person.id}${JSON.stringify(person.week)}`}
                week={person.week}
                pending={pending}
                saveLabel={asks ? "Enviar para aprobar" : "Guardar semana"}
                onSave={save}
                onError={fail}
              />
            </section>
          ) : (
            <section className="product-card">
              <h2>Toda la barbería</h2>
              <p>
                Feriados y cierres que valen para todos los barberos a la vez.
              </p>
            </section>
          )}
          <aside className="product-card">
            <h2>Días especiales</h2>
            {days.length + blocks.length > 0 && (
              <ul className="special-list">
                {days.map((d) => (
                  <li key={d.date}>
                    <span>
                      <strong>{longDay(d.date)}</strong>
                      {intervalsLabel(d.intervals)}
                    </span>
                    <button
                      type="button"
                      className="visit-link"
                      disabled={pending}
                      onClick={() =>
                        save({ kind: "day_clear", data: { date: d.date } })
                      }
                    >
                      Quitar
                    </button>
                  </li>
                ))}
                {blocks.map((b) => (
                  <li key={b.id}>
                    <span>
                      <strong>{localMoment(b.start)}</strong>
                      Bloqueado hasta{" "}
                      {b.end.slice(0, 10) === b.start.slice(0, 10)
                        ? b.end.slice(11)
                        : localMoment(b.end)}
                    </span>
                    <button
                      type="button"
                      className="visit-link"
                      disabled={pending}
                      onClick={() =>
                        save({ kind: "unblock", data: { id: b.id } })
                      }
                    >
                      Quitar
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <SpecialForm
              key={`${target}${days.length}${blocks.length}`}
              today={data.today}
              shop={!person}
              pending={pending}
              saveLabel={asks ? "Enviar para aprobar" : "Agregar"}
              onSave={save}
              onError={fail}
            />
          </aside>
        </div>
      )}
      {decided.length > 0 && (
        <details className="product-card decided">
          <summary>Cambios resueltos en los últimos 14 días</summary>
          {decided.map((r) => (
            <article key={r.id}>
              <h3>
                {manager && `${r.staff_name} · `}
                {statusLabel[r.status]}
              </h3>
              <Change request={r} />
            </article>
          ))}
        </details>
      )}
    </>
  );
}
