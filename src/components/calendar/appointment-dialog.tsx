"use client";
import { useState, useTransition } from "react";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { cancelAction, moveAction } from "@/modules/calendar/actions";
import { longDay, money, toTime } from "@/modules/calendar/time";
import type {
  CalendarAppointment,
  CalendarData,
} from "@/modules/calendar/schemas";
import { reminderLink } from "@/modules/calendar/whatsapp";
import { SlotFields } from "./slot-fields";
import { VisitButtons } from "./visit-buttons";

export function AppointmentDialog({
  businessId,
  businessName,
  data,
  appointment: a,
  onClose,
  onDone,
}: {
  businessId: string;
  businessName: string;
  data: CalendarData;
  appointment: CalendarAppointment;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [mode, setMode] = useState<"view" | "move" | "cancel">("view");
  const [slot, setSlot] = useState({
    staffId: a.staff_id,
    date: a.date,
    minute: a.start_minute,
  });
  const [error, setError] = useState<{ message: string; code?: string }>();
  const [pending, startTransition] = useTransition();
  const whatsapp = reminderLink(a, {
    today: data.today,
    business: businessName,
    staff: data.staff.find((s) => s.id === a.staff_id)?.name,
  });
  const back = () => {
    setMode("view");
    setError(undefined);
  };
  const move = (outsideHours: boolean) =>
    startTransition(async () => {
      const result = await moveAction({
        businessId,
        id: a.id,
        ...slot,
        outsideHours,
      });
      if (result.ok)
        onDone(
          `Turno de ${a.customer_name} movido: ${longDay(slot.date)} a las ${toTime(slot.minute)}.`,
        );
      else setError(result);
    });
  const cancel = () =>
    startTransition(async () => {
      const result = await cancelAction({ businessId, id: a.id });
      if (result.ok) onDone(`Turno de ${a.customer_name} cancelado.`);
      else setError(result);
    });
  const problem = error && (
    <p className="form-error" role="alert">
      {error.message}
    </p>
  );
  return (
    <Modal title={a.customer_name} onClose={onClose}>
      <dl className="facts">
        <div>
          <dt>Cuándo</dt>
          <dd>
            {longDay(a.date)}, {toTime(a.start_minute)} a{" "}
            {toTime(a.start_minute + a.duration_minutes)}
          </dd>
        </div>
        <div>
          <dt>Servicio</dt>
          <dd>
            {a.service_name} · {money(a.price_cents)}
          </dd>
        </div>
        <div>
          <dt>Barbero</dt>
          <dd>{data.staff.find((s) => s.id === a.staff_id)?.name}</dd>
        </div>
        {a.phone && (
          <div>
            <dt>Teléfono</dt>
            <dd>
              <a href={`tel:${a.phone.replace(/[^\d+]/g, "")}`}>{a.phone}</a>
            </dd>
          </div>
        )}
        {a.online && (
          <div>
            <dt>Origen</dt>
            <dd>Reserva online</dd>
          </div>
        )}
      </dl>
      {mode === "view" && (
        <>
          <VisitButtons
            businessId={businessId}
            data={data}
            appointment={a}
            onDone={onDone}
          />
          {a.visit === "pending" && a.date >= data.today && (
            <div className="modal-actions">
              {whatsapp && (
                <Button asChild size="sm">
                  <a href={whatsapp} target="_blank" rel="noopener noreferrer">
                    <MessageCircle aria-hidden /> Recordar por WhatsApp
                  </a>
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => setMode("move")}
              >
                Mover turno
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setMode("cancel")}
              >
                Cancelar turno
              </Button>
            </div>
          )}
        </>
      )}
      {mode === "move" && (
        <form
          className="access-form"
          onSubmit={(event) => {
            event.preventDefault();
            move(false);
          }}
        >
          <SlotFields
            staff={data.staff.filter((s) => s.active)}
            today={data.today}
            slot={slot}
            onChange={(value) => {
              setSlot(value);
              setError(undefined);
            }}
          />
          {problem}
          <div className="modal-actions">
            {error?.code === "OUTSIDE_HOURS" ? (
              <Button
                type="button"
                size="sm"
                disabled={pending}
                onClick={() => move(true)}
              >
                Mover igual
              </Button>
            ) : (
              <Button type="submit" size="sm" disabled={pending}>
                Guardar cambio
              </Button>
            )}
            <Button type="button" variant="outline" size="sm" onClick={back}>
              Volver
            </Button>
          </div>
        </form>
      )}
      {mode === "cancel" && (
        <div className="modal-confirm">
          <p>¿Cancelar este turno? El horario queda libre.</p>
          {problem}
          <div className="modal-actions">
            <Button size="sm" disabled={pending} onClick={cancel}>
              Sí, cancelar turno
            </Button>
            <Button variant="outline" size="sm" onClick={back}>
              No, volver
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
