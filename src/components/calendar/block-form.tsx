"use client";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { saveHoursAction } from "@/modules/hours/actions";
import { toMinute, toTime } from "@/modules/calendar/time";
import type { CalendarStaff } from "@/modules/calendar/schemas";
import type { Slot } from "./calendar";
import { SlotFields } from "./slot-fields";

/** Keeps a stretch of time free of bookings: lunch, an errand, a break. */
export function BlockForm({
  businessId,
  staff,
  today,
  slot,
  onChange,
  onDone,
}: {
  businessId: string;
  staff: CalendarStaff[];
  today: string;
  slot: Slot;
  onChange: (slot: Slot) => void;
  onDone: (message: string) => void;
}) {
  // One hour after the start until the person picks an end.
  const [chosenEnd, setChosenEnd] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const end = chosenEnd ?? Math.min(1440, slot.minute + 60);
  return (
    <form
      className="access-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (end <= slot.minute)
          return setError("La hora de fin tiene que ser posterior al inicio.");
        startTransition(async () => {
          const result = await saveHoursAction(businessId, slot.staffId, {
            kind: "block",
            data: {
              date: slot.date,
              start_minute: slot.minute,
              end_minute: end,
            },
          });
          if (result.ok) onDone(result.message ?? "Horario bloqueado.");
          else setError(result.message);
        });
      }}
    >
      <SlotFields staff={staff} today={today} slot={slot} onChange={onChange} />
      <label>
        Hasta
        <input
          type="time"
          required
          value={toTime(end)}
          onChange={(event) => {
            const minute = toMinute(event.target.value, true);
            if (minute !== null) setChosenEnd(minute);
          }}
        />
      </label>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? "Bloqueando…" : "Bloquear horario"}
      </Button>
    </form>
  );
}
