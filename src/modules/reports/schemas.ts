import { z } from "zod";
import { localDate } from "@/modules/availability/schemas";

const count = z.number().int().nonnegative();
const cents = z.number().int().nonnegative();
const minutes = z.number().int().nonnegative();

export const reportPeriods = [1, 7, 31] as const;

export const businessReport = z.object({
  timezone: z.string(),
  from: localDate,
  days: z.number().int().min(1).max(31),
  currency: z.literal("ARS"),
  now: z.iso.datetime({ offset: true }),
  totals: z.object({
    confirmed: count,
    cancelled: count,
    completed: count,
    absent: count,
    online: count,
    estimated_cents: cents,
    completed_cents: cents,
    absent_cents: cents,
    booked_minutes: minutes,
    available_minutes: minutes,
  }),
  by_day: z.array(
    z.object({
      date: localDate,
      confirmed: count,
      cancelled: count,
      estimated_cents: cents,
    }),
  ),
  by_staff: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      confirmed: count,
      completed: count,
      absent: count,
      estimated_cents: cents,
      booked_minutes: minutes,
      available_minutes: minutes,
    }),
  ),
  by_service: z.array(
    z.object({ name: z.string(), confirmed: count, estimated_cents: cents }),
  ),
});
export type BusinessReport = z.infer<typeof businessReport>;

export const reportQuery = z.object({
  from: localDate.optional(),
  days: z.coerce
    .number()
    .int()
    .refine((value) => (reportPeriods as readonly number[]).includes(value))
    .default(7),
});
