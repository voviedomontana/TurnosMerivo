import { z } from "zod";
export const roleSchema = z.enum(["owner", "admin", "barber"]);
export const credentialsSchema = z
  .object({ email: z.email().max(254), password: z.string().min(10).max(128) })
  .strict();
export const membershipSchema = z.object({
  id: z.uuid(),
  business_id: z.uuid(),
  name: z.string(),
  slug: z.string(),
  role: roleSchema,
  version: z.number().int().positive(),
});
export const meSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  full_name: z.string().nullable(),
  platform_admin: z.boolean(),
  memberships: z.array(membershipSchema),
});
export const memberSchema = z.object({
  id: z.uuid(),
  user_id: z.uuid().nullable(),
  email: z.string(),
  role: roleSchema,
  status: z.enum(["active", "invited", "suspended"]),
  version: z.number().int(),
  expires_at: z.string().nullable(),
});
export type Me = z.infer<typeof meSchema>;
export type Membership = z.infer<typeof membershipSchema>;
