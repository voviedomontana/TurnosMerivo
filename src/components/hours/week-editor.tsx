"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { fromDraft, toDraft, WEEKDAYS, type Shift } from "@/modules/hours/week";
import type { HoursChange, HoursOverview } from "@/modules/hours/schemas";

export function WeekEditor({
  week,
  saveLabel,
  pending,
  onSave,
  onError,
}: {
  week: HoursOverview["staff"][number]["week"];
  saveLabel: string;
  pending: boolean;
  onSave: (change: HoursChange) => void;
  onError: (message: string) => void;
}) {
  const [draft, setDraft] = useState(() => toDraft(week));
  const setDay = (day: number, shifts: Shift[]) =>
    setDraft((current) => current.map((d, i) => (i === day ? shifts : d)));
  const firstWorked = draft.find((shifts) => shifts.length);
  return (
    <form
      className="week"
      onSubmit={(event) => {
        event.preventDefault();
        const result = fromDraft(draft);
        if ("error" in result) onError(result.error);
        else onSave({ kind: "week", data: result });
      }}
    >
      {draft.map((shifts, day) => (
        <fieldset key={WEEKDAYS[day]}>
          <legend className="sr-only">{WEEKDAYS[day]}</legend>
          <label className="check-label">
            <input
              type="checkbox"
              checked={shifts.length > 0}
              onChange={(e) =>
                setDay(
                  day,
                  e.target.checked
                    ? (firstWorked ?? [{ start: "09:00", end: "18:00" }])
                    : [],
                )
              }
            />
            {WEEKDAYS[day]}
          </label>
          <div className="week-shifts">
            {!shifts.length && <span className="field-hint">No trabaja</span>}
            {shifts.map((shift, index) => (
              <div className="shift" key={index}>
                <input
                  type="time"
                  required
                  aria-label={`${WEEKDAYS[day]}, desde`}
                  value={shift.start}
                  onChange={(e) =>
                    setDay(
                      day,
                      shifts.map((s, i) =>
                        i === index ? { ...s, start: e.target.value } : s,
                      ),
                    )
                  }
                />
                <span>a</span>
                <input
                  type="time"
                  required
                  aria-label={`${WEEKDAYS[day]}, hasta`}
                  value={shift.end}
                  onChange={(e) =>
                    setDay(
                      day,
                      shifts.map((s, i) =>
                        i === index ? { ...s, end: e.target.value } : s,
                      ),
                    )
                  }
                />
              </div>
            ))}
            {shifts.length === 1 && (
              <button
                type="button"
                className="visit-link"
                onClick={() =>
                  setDay(day, [
                    { start: shifts[0].start, end: "13:00" },
                    { start: "14:00", end: shifts[0].end },
                  ])
                }
              >
                + Corte al mediodía
              </button>
            )}
            {shifts.length > 1 && (
              <button
                type="button"
                className="visit-link"
                onClick={() =>
                  setDay(day, [
                    { start: shifts[0].start, end: shifts.at(-1)!.end },
                  ])
                }
              >
                Quitar corte
              </button>
            )}
          </div>
        </fieldset>
      ))}
      <Button type="submit" disabled={pending}>
        {saveLabel}
      </Button>
    </form>
  );
}
