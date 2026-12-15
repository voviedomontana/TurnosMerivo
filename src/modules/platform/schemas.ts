import { z } from "zod";

export const platformOverview = z.object({
  businesses: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      slug: z.string(),
      status: z.enum(["active", "suspended", "archived"]),
      public_page: z.boolean(),
    }),
  ),
  users: z.array(
    z.object({
      id: z.uuid(),
      email: z.string(),
      full_name: z.string().nullable(),
      active: z.boolean(),
      platform_admin: z.boolean(),
      has_mfa: z.boolean(),
      access: z.array(
        z.object({
          business_id: z.uuid(),
          role: z.enum(["owner", "admin", "barber"]),
        }),
      ),
    }),
  ),
});
export type PlatformOverview = z.infer<typeof platformOverview>;
export type PlatformUser = PlatformOverview["users"][number];
export type PlatformBusiness = PlatformOverview["businesses"][number];

export const passwordInput = z.string().min(10).max(128);
export const accessRole = z.enum(["admin", "barber"]).nullable();
export const newUserInput = z.strictObject({
  email: z.email().max(254),
  fullName: z.string().trim().min(1).max(100),
  password: passwordInput,
  businessId: z.uuid().nullable(),
  role: accessRole,
});
export const businessInput = z.strictObject({
  id: z.uuid().nullable(),
  name: z.string().trim().min(1).max(120),
  slug: z
    .string()
    .max(40)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    .nullable(),
  status: z.enum(["active", "suspended"]),
});

/** "Barbería Don José" → "barberia-don-jose". */
export const suggestSlug = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "");
