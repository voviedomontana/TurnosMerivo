import { z } from "zod";

const instant = z.iso.datetime({ offset: true });

export const staffNotice = z
  .object({
    id: z.uuid(),
    appointment_id: z.uuid(),
    event_type: z.enum(["created", "rescheduled", "cancelled"]),
    origin: z.enum(["public", "team"]),
    created_at: instant,
    starts_at: instant,
    previous_starts_at: instant.nullable(),
    service_name: z.string(),
    staff_name: z.string(),
    customer_name: z.string(),
    unread: z.boolean(),
  })
  .strict();
export type StaffNotice = z.infer<typeof staffNotice>;

const cursorValue = z.object({ before: instant, before_id: z.uuid() }).strict();

/** Rows as returned by the database function. */
export const noticePageRow = z.object({
  timezone: z.string(),
  now: instant,
  last_seen_at: instant.nullable(),
  data: z.array(staffNotice),
  page: z.object({ has_more: z.boolean(), next: cursorValue.nullable() }),
});

/** Public HTTP shape: the keyset is an opaque cursor. */
export const noticePage = noticePageRow.omit({ page: true }).extend({
  page: z.object({
    has_more: z.boolean(),
    next_cursor: z.string().nullable(),
  }),
});
export type NoticePage = z.infer<typeof noticePage>;

export const unreadNotices = z
  .object({
    unread: z.number().int().min(0).max(100),
    latest_at: instant.nullable(),
  })
  .strict();
export type UnreadNotices = z.infer<typeof unreadNotices>;

export const noticeQuery = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).default(30),
    cursor: z
      .string()
      .min(1)
      .max(512)
      .regex(/^[A-Za-z0-9_-]+$/)
      .optional(),
  })
  .strict();

export const markReadInput = z.object({ until: instant }).strict();
export const markReadResult = z.object({ last_seen_at: instant }).strict();

export function encodeNoticeCursor(value: z.infer<typeof cursorValue>) {
  return Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
}
export function decodeNoticeCursor(cursor: string) {
  return cursorValue.parse(
    JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")),
  );
}
