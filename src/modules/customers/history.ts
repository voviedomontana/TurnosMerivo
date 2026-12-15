import { z } from "zod";

const instant = z.iso.datetime({ offset: true });
const count = z.number().int().nonnegative();

const historyItem = z.object({
  id: z.uuid(),
  starts_at: instant,
  status: z.enum(["confirmed", "cancelled"]),
  service_name: z.string(),
  staff_name: z.string(),
  price_cents: z.number().int().nonnegative(),
  attendance: z.enum([
    "unmarked",
    "arrived",
    "in_service",
    "completed",
    "absent",
  ]),
});
export type CustomerHistoryItem = z.infer<typeof historyItem>;

const summary = z.object({
  visits: count,
  attended: count,
  absent: count,
  cancelled: count,
  spent_cents: z.number().int().nonnegative(),
  first_visit_at: instant.nullable(),
  last_visit_at: instant.nullable(),
  next: z
    .object({
      id: z.uuid(),
      starts_at: instant,
      service_name: z.string(),
      staff_name: z.string(),
    })
    .nullable(),
  top_service: z.string().nullable(),
  top_staff: z.string().nullable(),
});

const cursorValue = z.object({ before: instant, before_id: z.uuid() });

export const customerHistoryRow = z.object({
  timezone: z.string(),
  now: instant,
  summary,
  data: z.array(historyItem),
  page: z.object({ has_more: z.boolean(), next: cursorValue.nullable() }),
});

export const customerHistory = customerHistoryRow.omit({ page: true }).extend({
  page: z.object({
    has_more: z.boolean(),
    next_cursor: z.string().nullable(),
  }),
});
export type CustomerHistory = z.infer<typeof customerHistory>;

export const historyQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z
    .string()
    .min(1)
    .max(512)
    .regex(/^[A-Za-z0-9_-]+$/)
    .optional(),
});

export function encodeHistoryCursor(value: z.infer<typeof cursorValue>) {
  return Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
}
export function decodeHistoryCursor(cursor: string) {
  return cursorValue.parse(
    JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")),
  );
}
