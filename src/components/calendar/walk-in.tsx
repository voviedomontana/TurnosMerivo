"use client";
import { useState, useTransition } from "react";
import { UserRoundCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { walkInAction } from "@/modules/calendar/actions";
import { money } from "@/modules/calendar/time";
import type { CalendarData } from "@/modules/calendar/schemas";

/**
 * Someone came in without a booking. With one barber and one service a single
 * tap books it; otherwise the only question is which one.
 */
export function WalkIn({
  businessId,
  data,
  onDone,
}: {
  businessId: string;
  data: CalendarData;
  onDone: (message: string) => void;
}) {
  const [open, setOpen] = useState(false);
  // Kept while retrying, so a double tap books only once.
  const [id, setId] = useState(() => crypto.randomUUID());
  const [chosen, setChosen] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const staff = data.staff.filter((s) => s.active && s.services.length);
  const busy = (staffId: string) =>
    data.appointments.some(
      (a) =>
        a.staff_id === staffId &&
        a.date === data.today &&
        a.start_minute <= data.now_minute &&
        a.start_minute + a.duration_minutes > data.now_minute,
    );
  const person =
    staff.find((s) => s.id === chosen) ??
    staff.find((s) => !busy(s.id)) ??
    staff[0];
  if (!person) return null;

  const book = (serviceId: string) =>
    startTransition(async () => {
      const result = await walkInAction({
        businessId,
        id,
        staffId: person.id,
        serviceId,
      });
      if (!result.ok) {
        setError(result.message);
        return setOpen(true);
      }
      setId(crypto.randomUUID());
      setChosen(null);
      setOpen(false);
      onDone(`Cliente sin turno agendado ahora con ${person.name}.`);
    });
  return (
    <>
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => {
          setError("");
          if (staff.length === 1 && person.services.length === 1)
            book(person.services[0].id);
          else setOpen(true);
        }}
      >
        <UserRoundCheck aria-hidden /> Sin turno
      </Button>
      {open && (
        <Modal title="Cliente sin turno, ahora" onClose={() => setOpen(false)}>
          {staff.length > 1 && (
            <div className="segmented" role="group" aria-label="Barbero">
              {staff.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={s.id === person.id}
                  onClick={() => {
                    setChosen(s.id);
                    setError("");
                  }}
                >
                  {s.name}
                </button>
              ))}
            </div>
          )}
          <p className="visit-hint">
            Tocá el servicio: queda agendado y con la asistencia marcada.
          </p>
          <div className="walk-in-services">
            {person.services.map((s) => (
              <Button
                key={s.id}
                variant="outline"
                disabled={pending}
                onClick={() => book(s.id)}
              >
                {s.name} · {s.duration_minutes} min · {money(s.price_cents)}
              </Button>
            ))}
          </div>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
        </Modal>
      )}
    </>
  );
}
