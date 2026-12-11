import { z } from "zod";
import { pricingSchema } from "./promotions";
const name = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .transform((value) => value.normalize("NFC"));
const serviceFields = z
  .object({
    name,
    description: z.string().trim().max(1000).nullable().default(null),
    category: z.string().trim().max(100).nullable().default(null),
    price_cents: z.number().int().min(0).max(2147483647),
    duration_minutes: z.number().int().min(5).max(480),
    buffer_minutes: z.number().int().min(0).max(120).default(0),
    active: z.boolean().default(true),
    sort_order: z.number().int().min(0).max(10000).default(0),
    promotion_price_cents: z
      .number()
      .int()
      .min(0)
      .max(2147483647)
      .nullable()
      .optional(),
    promotion_starts_at: z.iso.datetime({ offset: true }).nullable().optional(),
    promotion_ends_at: z.iso.datetime({ offset: true }).nullable().optional(),
  })
  .strict();
function validatePromotion(
  value: z.infer<typeof serviceFields>,
  context: z.RefinementCtx,
) {
  const fields = [
    value.promotion_price_cents,
    value.promotion_starts_at,
    value.promotion_ends_at,
  ];
  if (fields.every((v) => v === undefined) || fields.every((v) => v === null))
    return;
  if (
    fields.some((v) => v === null || v === undefined) ||
    value.promotion_price_cents! >= value.price_cents ||
    Date.parse(value.promotion_starts_at!) >=
      Date.parse(value.promotion_ends_at!)
  )
    context.addIssue({
      code: "custom",
      message: "Invalid promotion window or price",
      path: ["promotion_price_cents"],
    });
}
export const serviceInput = serviceFields.superRefine(validatePromotion);
export const serviceRecord = serviceFields
  .extend({
    id: z.uuid(),
    business_id: z.uuid(),
    currency: z.literal("ARS"),
    version: z.number().int().positive(),
    deleted_at: z.string().nullable(),
    pricing: pricingSchema.optional(),
  })
  .superRefine(validatePromotion);
export type ServiceRecord = z.infer<typeof serviceRecord>;

export function moneyToCents(value: FormDataEntryValue | null): number {
  if (
    typeof value !== "string" ||
    !/^\d{1,8}([.,]\d{1,2})?$/.test(value.trim())
  )
    throw new Error("PRICE_FORMAT");
  const [whole, fraction = ""] = value.trim().split(/[.,]/);
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (cents > 2147483647) throw new Error("PRICE_FORMAT");
  return cents;
}
