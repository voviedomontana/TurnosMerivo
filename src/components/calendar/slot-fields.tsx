"use client";
import { toMinute, toTime } from "@/modules/calendar/time";
import type { CalendarStaff } from "@/modules/calendar/schemas";
import type { Slot } from "./calendar";

/** Barber, date and time: shared by booking and moving. */
export function SlotFields({
  staff,
  today,
  slot,
  onChange,
}: {
  staff: CalendarStaff[];
  today: string;
  slot: Slot;
  onChange: (slot: Slot) => void;
}) {
  return (
    <>
      {staff.length > 1 && (
        <label>
          Barbero
          <select
            value={slot.staffId}
            onChange={(e) => onChange({ ...slot, staffId: e.target.value })}
          >
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="field-row">
        <label>
          Fecha
          <input
            type="date"
            required
            min={today}
            value={slot.date}
            onChange={(e) =>
              e.target.value && onChange({ ...slot, date: e.target.value })
            }
          />
        </label>
        <label>
          Hora
          <input
            type="time"
            required
            value={toTime(slot.minute)}
            onChange={(e) => {
              const minute = toMinute(e.target.value);
              if (minute !== null) onChange({ ...slot, minute });
            }}
          />
        </label>
      </div>
    </>
  );
}
