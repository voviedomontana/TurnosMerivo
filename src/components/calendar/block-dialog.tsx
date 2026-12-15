"use client";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { saveHoursAction } from "@/modules/hours/actions";
import { longDay, toTime } from "@/modules/calendar/time";
import type { CalendarBlock, CalendarData } from "@/modules/calendar/schemas";

/** A blocked stretch, opened from the calendar to free it. */
export function BlockDialog({
  businessId,
  data,
  block,
  onClose,
  onDone,
}: {
  businessId: string;
  data: CalendarData;
  block: CalendarBlock;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const allowed = data.can_manage || !block.shop;
  const remove = () =>
    startTransition(async () => {
      const result = await saveHoursAction(
        businessId,
        block.shop ? null : block.staff_id,
        { kind: "unblock", data: { id: block.id } },
      );
      if (result.ok) onDone(result.message ?? "Bloqueo quitado.");
      else setError(result.message);
    });
  return (
    <Modal title="Horario bloqueado" onClose={onClose}>
      <div className="modal-confirm">
        <p>
          {block.shop
            ? "Toda la barbería"
            : data.staff.find((s) => s.id === block.staff_id)?.name}
          {`, ${longDay(block.date)}, ${toTime(block.start_minute)} a ${toTime(block.end_minute)}.`}
        </p>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {allowed ? (
          <div className="modal-actions">
            <Button size="sm" disabled={pending} onClick={remove}>
              Quitar bloqueo
            </Button>
          </div>
        ) : (
          <p className="visit-hint">Sólo lo puede quitar el administrador.</p>
        )}
      </div>
    </Modal>
  );
}
