import { z } from "zod";

export const localDate = z.iso.date();
export const startMinute = z.number().int().min(0).max(1439);
const interval = z.object({
  start_minute: startMinute,
  end_minute: z.number().int().min(1).max(1440),
});
export const calendarSchema = z.object({
  from: localDate,
  days: z.number().int().min(1).max(7),
  timezone: z.string(),
  today: localDate,
  now_minute: z.number().int(),
  can_manage: z.boolean(),
  staff: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      active: z.boolean(),
      hours: z.record(z.string(), z.array(interval)),
      services: z.array(
        z.object({
          id: z.uuid(),
          name: z.string(),
          duration_minutes: z.number().int(),
          price_cents: z.number().int(),
        }),
      ),
    }),
  ),
  appointments: z.array(
    z.object({
      id: z.uuid(),
      staff_id: z.uuid(),
      customer_name: z.string(),
      phone: z.string().nullable(),
      service_name: z.string(),
      price_cents: z.number().int(),
      date: localDate,
      start_minute: z.number().int(),
      duration_minutes: z.number().int(),
      online: z.boolean(),
      visit: z.enum(["pending", "absent", "attended"]),
      marked_at: z.string().nullable(),
      arrived_at: z.string().nullable(),
      late_minutes: z.number().int().nullable(),
      finished_at: z.string().nullable(),
      /** Real length, from arrival to finish. */
      service_minutes: z.number().int().nullable(),
      can_finish: z.boolean(),
    }),
  ),
  blocks: z.array(
    z.object({
      id: z.uuid(),
      staff_id: z.uuid(),
      /** Covers the whole shop, not one barber. */
      shop: z.boolean(),
      date: localDate,
      start_minute: z.number().int(),
      end_minute: z.number().int(),
    }),
  ),
});
export type CalendarData = z.infer<typeof calendarSchema>;
export type CalendarStaff = CalendarData["staff"][number];
export type CalendarBlock = CalendarData["blocks"][number];
export type CalendarAppointment = CalendarData["appointments"][number];

export const customerOptions = z.array(
  z.object({ id: z.uuid(), name: z.string(), phone: z.string().nullable() }),
);
export type CustomerOption = z.infer<typeof customerOptions>[number];

const slot = {
  businessId: z.uuid(),
  id: z.uuid(),
  staffId: z.uuid(),
  date: localDate,
  minute: startMinute,
  outsideHours: z.boolean(),
};
export const bookInput = z.strictObject({
  ...slot,
  serviceId: z.uuid(),
  customerId: z.uuid().nullable(),
  customerName: z.string().max(120),
  customerPhone: z.string().max(64),
});
export const walkInInput = z.strictObject({
  businessId: z.uuid(),
  id: z.uuid(),
  staffId: z.uuid(),
  serviceId: z.uuid(),
});
export const moveInput = z.strictObject(slot);
export const cancelInput = z.strictObject({
  businessId: z.uuid(),
  id: z.uuid(),
});
export const visitInput = z.strictObject({
  ...cancelInput.shape,
  visit: z.enum(["attended", "finished", "reopened", "absent", "pending"]),
  /** Local arrival "YYYY-MM-DDTHH:MM"; null records the current moment. */
  arrival: z
    .strictObject({
      local: z.string().length(16),
      timezone: z.string().max(64),
    })
    .nullable(),
});
