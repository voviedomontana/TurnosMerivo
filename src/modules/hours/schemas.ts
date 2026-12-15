import { z } from "zod";
import { localDate, startMinute } from "@/modules/calendar/schemas";

const endMinute = z.number().int().min(1).max(1440);
const interval = z.object({ start_minute: startMinute, end_minute: endMinute });
const weekly = interval.extend({ weekday: z.number().int().min(1).max(7) });

/** Same shapes the database stores; staffId null means the whole shop. */
export const hoursChange = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("week"),
    data: z.object({ intervals: z.array(weekly).max(14) }),
  }),
  z.object({
    kind: z.literal("day"),
    data: z.object({ date: localDate, intervals: z.array(interval).max(4) }),
  }),
  z.object({
    kind: z.literal("day_clear"),
    data: z.object({ date: localDate }),
  }),
  z.object({
    kind: z.literal("block"),
    data: interval.extend({ date: localDate }),
  }),
  z.object({ kind: z.literal("unblock"), data: z.object({ id: z.uuid() }) }),
]);
export type HoursChange = z.infer<typeof hoursChange>;

export const hoursResult = z.object({
  status: z.enum(["pending", "applied", "discarded"]),
  outside: z.number().int(),
});
export const hoursOverview = z.object({
  today: localDate,
  can_manage: z.boolean(),
  approval_required: z.boolean(),
  staff: z.array(
    z.object({ id: z.uuid(), name: z.string(), week: z.array(weekly) }),
  ),
  days: z.array(
    z.object({
      staff_id: z.uuid().nullable(),
      date: localDate,
      intervals: z.array(interval),
    }),
  ),
  blocks: z.array(
    z.object({
      id: z.uuid(),
      staff_id: z.uuid().nullable(),
      start: z.string(),
      end: z.string(),
    }),
  ),
  requests: z.array(
    z
      .object({
        id: z.uuid(),
        staff_id: z.uuid(),
        staff_name: z.string(),
        status: z.enum(["pending", "approved", "rejected"]),
        created_at: z.string(),
        block_start: z.string().nullable(),
      })
      .and(hoursChange),
  ),
});
export type HoursOverview = z.infer<typeof hoursOverview>;
export type HoursRequest = HoursOverview["requests"][number];
