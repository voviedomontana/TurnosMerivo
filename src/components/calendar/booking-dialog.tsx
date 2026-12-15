"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { bookAction, searchCustomersAction } from "@/modules/calendar/actions";
import { longDay, money, toTime } from "@/modules/calendar/time";
import type { CalendarData, CustomerOption } from "@/modules/calendar/schemas";
import type { Slot } from "./calendar";
import { BlockForm } from "./block-form";
import { SlotFields } from "./slot-fields";

export function BookingDialog({
  businessId,
  data,
  slot: initial,
  onClose,
  onDone,
}: {
  businessId: string;
  data: CalendarData;
  slot: Slot;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  // The same id on every retry makes a double tap book only once.
  const [id] = useState(() => crypto.randomUUID());
  const [slot, setSlot] = useState(initial);
  const [blocking, setBlocking] = useState(false);
  const [service, setService] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [customer, setCustomer] = useState<CustomerOption | null>(null);
  const [found, setFound] = useState<CustomerOption[]>([]);
  const [error, setError] = useState<{ message: string; code?: string }>();
  const [pending, startTransition] = useTransition();
  const search = useRef(0);
  const active = data.staff.filter((s) => s.active);
  const services = active.find((s) => s.id === slot.staffId)?.services ?? [];
  const serviceId = services.some((s) => s.id === service)
    ? service
    : services[0]?.id;

  useEffect(() => {
    const turn = ++search.current;
    const query = name.trim();
    if (customer || query.length < 2) return;
    const timer = window.setTimeout(async () => {
      const options = await searchCustomersAction(businessId, query);
      if (turn === search.current) setFound(options);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [businessId, customer, name]);
  const suggestions = customer || name.trim().length < 2 ? [] : found;

  const submit = (outsideHours: boolean) => {
    if (!serviceId) return;
    startTransition(async () => {
      const result = await bookAction({
        businessId,
        id,
        staffId: slot.staffId,
        serviceId,
        date: slot.date,
        minute: slot.minute,
        customerId: customer?.id ?? null,
        customerName: name,
        customerPhone: phone,
        outsideHours,
      });
      if (result.ok)
        onDone(
          `Turno agendado: ${name.trim()}, ${longDay(slot.date)} a las ${toTime(slot.minute)}.`,
        );
      else setError(result);
    });
  };
  return (
    <Modal
      title={blocking ? "Bloquear horario" : "Nuevo turno"}
      onClose={onClose}
    >
      <div className="segmented" role="group" aria-label="¿Qué querés hacer?">
        <button
          type="button"
          aria-pressed={!blocking}
          onClick={() => setBlocking(false)}
        >
          Turno
        </button>
        <button
          type="button"
          aria-pressed={blocking}
          onClick={() => setBlocking(true)}
        >
          Bloquear
        </button>
      </div>
      {blocking ? (
        <BlockForm
          businessId={businessId}
          staff={active}
          today={data.today}
          slot={slot}
          onChange={setSlot}
          onDone={onDone}
        />
      ) : (
        <form
          className="access-form"
          onSubmit={(event) => {
            event.preventDefault();
            submit(false);
          }}
        >
          <div className="suggest">
            <label>
              Cliente
              <input
                autoFocus
                required
                maxLength={120}
                autoComplete="off"
                placeholder="Nombre"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setCustomer(null);
                }}
              />
            </label>
            {suggestions.length > 0 && (
              <ul aria-label="Clientes guardados">
                {suggestions.map((option) => (
                  <li key={option.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomer(option);
                        setName(option.name);
                        setPhone(option.phone ?? "");
                        setFound([]);
                      }}
                    >
                      {option.name}
                      {option.phone && <span>{option.phone}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <label>
            Teléfono (opcional)
            <input
              type="tel"
              maxLength={64}
              autoComplete="off"
              value={phone}
              readOnly={customer !== null}
              onChange={(e) => setPhone(e.target.value)}
            />
          </label>
          <SlotFields
            staff={active}
            today={data.today}
            slot={slot}
            onChange={(value) => {
              setSlot(value);
              setError(undefined);
            }}
          />
          {services.length ? (
            <label>
              Servicio
              <select
                value={serviceId}
                onChange={(e) => setService(e.target.value)}
              >
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} · {s.duration_minutes} min · {money(s.price_cents)}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p className="form-error" role="alert">
              Este barbero no tiene servicios asignados. El administrador los
              asigna en Negocio → Equipo.
            </p>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error.message}
            </p>
          )}
          {error?.code === "OUTSIDE_HOURS" ? (
            <Button
              type="button"
              disabled={pending}
              onClick={() => submit(true)}
            >
              Agendar igual
            </Button>
          ) : (
            <Button type="submit" disabled={pending || !serviceId}>
              {pending ? "Agendando…" : "Agendar turno"}
            </Button>
          )}
        </form>
      )}
    </Modal>
  );
}
