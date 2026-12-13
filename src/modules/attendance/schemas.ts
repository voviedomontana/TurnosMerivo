import { z } from "zod";
import { localDate } from "@/modules/availability/schemas";

const version = z.number().int().min(0).max(2147483647);
const instant = z.iso.datetime({ offset: true });
export const attendanceStatus = z.enum([
  "unmarked",
  "arrived",
  "in_service",
  "completed",
  "absent",
]);
export const attendanceMetadata = z.object({
  id: z.uuid(),
  appointment_version: version.min(1),
  appointment_status: z.enum(["confirmed", "cancelled"]),
  starts_at: instant,
  scheduled_start_at: instant,
  status: attendanceStatus,
  arrived_at: instant.nullable(),
  // Optional so a projection from before the service-states migration parses.
  started_at: instant.nullable().optional(),
  completed_at: instant.nullable().optional(),
  version,
  updated_at: instant.nullable(),
  late: z.boolean(),
  delay_minutes: z.number().int().nonnegative().nullable(),
});
export const attendanceItem = attendanceMetadata.extend({
  customer_name: z.string(),
  staff_name: z.string(),
  service_name: z.string(),
});
export const attendancePage = z.object({
  from: localDate,
  days: z.number().int(),
  timezone: z.string(),
  now: instant,
  data: z.array(attendanceItem),
  page: z.object({ has_more: z.boolean(), next_cursor: z.string().nullable() }),
});
export const attendanceQuery = z
  .object({
    from: localDate.optional(),
    days: z.coerce.number().int().min(1).max(31).default(1),
    incidents: z.enum(["true", "false"]).default("false"),
    limit: z.coerce.number().int().min(1).max(200).default(50),
    cursor: z
      .string()
      .min(1)
      .max(1024)
      .regex(/^[A-Za-z0-9_-]+$/)
      .optional(),
  })
  .strict();
export const attendanceInput = z
  .object({
    status: attendanceStatus,
    arrived_at: instant.nullable().optional(),
    reason: z
      .string()
      .trim()
      .min(1)
      .max(500)
      .refine((value) => !/[\u0000-\u001f\u007f-\u009f]/u.test(value))
      .optional(),
  })
  .strict()
  .refine((value) => !value.arrived_at || value.status === "arrived");
export const attendanceMatch = z
  .string()
  .regex(/^"[1-9][0-9]*:(0|[1-9][0-9]*)"$/)
  .transform((value) => value.slice(1, -1).split(":").map(Number))
  .pipe(z.tuple([version.min(1), version]));
export type AttendanceItem = z.infer<typeof attendanceItem>;
export type AttendancePage = z.infer<typeof attendancePage>;
