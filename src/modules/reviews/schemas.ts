import { z } from "zod";
export const reviewInput = z
  .object({
    rating: z.number().int().min(1).max(5),
    comment: z
      .string()
      .normalize("NFC")
      .trim()
      .max(2000)
      .refine(
        (value) =>
          !/[\u0000-\u001f\u007f-\u009f]/u.test(value.replace(/[\n\t]/g, "")),
      )
      .optional(),
  })
  .strict();
export const reviewStatus = z
  .object({ submitted: z.boolean(), can_submit: z.boolean() })
  .strict();
export const reviewReceipt = z
  .object({ id: z.uuid(), submitted: z.literal(true) })
  .strict();
export const privateReviewPage = z.object({
  timezone: z.string(),
  data: z.array(
    z.object({
      id: z.uuid(),
      appointment_id: z.uuid(),
      rating: z.number().int().min(1).max(5),
      comment: z.string().nullable(),
      created_at: z.iso.datetime({ offset: true }),
      customer_name: z.string(),
      staff_name: z.string(),
      service_name: z.string(),
      starts_at: z.iso.datetime({ offset: true }),
    }),
  ),
  page: z.object({ has_more: z.boolean(), next_cursor: z.string().nullable() }),
});
export type PrivateReviewPage = z.infer<typeof privateReviewPage>;
