"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { parseShifts } from "@/modules/hours/week";
import type { HoursChange } from "@/modules/hours/schemas";

type Kind = "closed" | "hours" | "block";

/** One form for everything that breaks the weekly routine. */
export function SpecialForm({
  today,
  shop,
  saveLabel,
  pending,
  onSave,
  onError,
}: {
  today: string;
  shop: boolean;
  saveLabel: string;
  pending: boolean;
  onSave: (change: HoursChange) => void;
  onError: (message: string) => void;
}) {
  const [kind, setKind] = useState<Kind>("closed");
  const [date, setDate] = useState("");
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("13:00");
  return (
    <form
      className="access-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (kind === "closed")
          return onSave({ kind: "day", data: { date, intervals: [] } });
        const shift = parseShifts([{ start, end }])?.[0];
        if (!shift)
          return onError(
            "La hora de fin tiene que ser posterior a la de inicio.",
          );
        onSave(
          kind === "hours"
            ? { kind: "day", data: { date, intervals: [shift] } }
            : { kind: "block", data: { date, ...shift } },
        );
      }}
    >
      <label>
        ¿Qué cambia?
        <select value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
          <option value="closed">
            {shop ? "Cerrado todo el día" : "No trabaja ese día"}
          </option>
          <option value="hours">Otro horario ese día</option>
          <option value="block">Bloquear un rato</option>
        </select>
      </label>
      <label>
        Fecha
        <input
          type="date"
          required
          min={today}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </label>
      {kind !== "closed" && (
        <div className="field-row">
          <label>
            Desde
            <input
              type="time"
              required
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </label>
          <label>
            Hasta
            <input
              type="time"
              required
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </label>
        </div>
      )}
      <Button type="submit" variant="outline" disabled={pending}>
        {saveLabel}
      </Button>
    </form>
  );
}
