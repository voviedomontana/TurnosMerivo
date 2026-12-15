"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { authAdminClient } from "@/modules/auth/auth-admin";
import { AccessError, accessMessage, rpc } from "@/modules/auth/service";
import {
  accessRole,
  businessInput,
  newUserInput,
  passwordInput,
} from "./schemas";
import { readPlatform } from "./service";

export type PlatformResult = { ok: boolean; message: string };

const messages: Record<string, string> = {
  SLUG_TAKEN: "Ya hay un negocio con esa dirección web. Probá con otra.",
  INVALID_SLUG:
    "La dirección web lleva sólo minúsculas, números y guiones (mínimo 3).",
  USER_EXISTS: "Ya existe un usuario con ese email.",
  WEAK_PASSWORD: "La contraseña no es válida. Usá al menos 10 caracteres.",
  ADMIN_KEY_MISSING:
    "Falta configurar SUPABASE_AUTH_ADMIN_KEY en el servidor para gestionar usuarios.",
  FORBIDDEN: "Esa cuenta no se puede cambiar desde acá.",
};
async function attempt(work: () => Promise<string>): Promise<PlatformResult> {
  try {
    const message = await work();
    revalidatePath("/consola");
    return { ok: true, message };
  } catch (error) {
    if (error instanceof AccessError)
      return {
        ok: false,
        message: messages[error.code] ?? accessMessage(error),
      };
    return { ok: false, message: "Revisá los datos ingresados." };
  }
}
/**
 * Authorizes in the database first; the privileged Auth key is only created
 * afterwards, and never acts on the owner's own account.
 */
async function managedUser(userId: string) {
  const { users } = await readPlatform();
  const user = users.find((item) => item.id === z.uuid().parse(userId));
  if (!user) throw new AccessError("NOT_FOUND", 404);
  if (user.platform_admin) throw new AccessError("FORBIDDEN", 403);
  return user;
}
function authAdmin() {
  if (!process.env.SUPABASE_AUTH_ADMIN_KEY)
    throw new AccessError("ADMIN_KEY_MISSING", 503);
  return authAdminClient();
}
export async function createUserAction(
  input: z.input<typeof newUserInput>,
): Promise<PlatformResult> {
  return attempt(async () => {
    const value = newUserInput.parse(input);
    await readPlatform();
    const { data, error } = await authAdmin().createUser({
      email: value.email,
      password: value.password,
      // No email is sent: the owner hands over the credentials.
      email_confirm: true,
    });
    if (error)
      throw new AccessError(
        error.code === "email_exists" || error.code === "user_already_exists"
          ? "USER_EXISTS"
          : error.code === "weak_password"
            ? "WEAK_PASSWORD"
            : "UNAVAILABLE",
        409,
      );
    await rpc("platform_save_user", {
      p_user_id: data.user.id,
      p_full_name: value.fullName,
      p_active: true,
    });
    if (value.businessId && value.role)
      await rpc("platform_set_access", {
        p_user_id: data.user.id,
        p_business_id: value.businessId,
        p_role: value.role,
      });
    return "Usuario creado. Ya puede ingresar con su email y contraseña.";
  });
}
export async function setAccessAction(
  userId: string,
  businessId: string,
  role: "admin" | "barber" | null,
): Promise<PlatformResult> {
  return attempt(async () => {
    await rpc("platform_set_access", {
      p_user_id: z.uuid().parse(userId),
      p_business_id: z.uuid().parse(businessId),
      p_role: accessRole.parse(role),
    });
    return role ? "Acceso actualizado." : "Acceso quitado.";
  });
}
export async function renameUserAction(
  userId: string,
  fullName: string,
): Promise<PlatformResult> {
  return attempt(async () => {
    const { users } = await readPlatform();
    const user = users.find((item) => item.id === z.uuid().parse(userId));
    if (!user) throw new AccessError("NOT_FOUND", 404);
    await rpc("platform_save_user", {
      p_user_id: user.id,
      p_full_name: z.string().trim().min(1).max(100).parse(fullName),
      p_active: user.active,
    });
    return "Nombre guardado.";
  });
}
export async function setPasswordAction(
  userId: string,
  password: string,
): Promise<PlatformResult> {
  return attempt(async () => {
    const user = await managedUser(userId);
    const { error } = await authAdmin().updateUserById(user.id, {
      password: passwordInput.parse(password),
      // Accounts invited by email before v2 may have never been confirmed.
      email_confirm: true,
    });
    if (error)
      throw new AccessError(
        error.code === "weak_password" ? "WEAK_PASSWORD" : "UNAVAILABLE",
        503,
      );
    return "Contraseña cambiada. Pasásela a la persona.";
  });
}
export async function setActiveAction(
  userId: string,
  active: boolean,
): Promise<PlatformResult> {
  return attempt(async () => {
    const user = await managedUser(userId);
    const on = z.boolean().parse(active);
    // The database decides on every request, so this takes effect at once;
    // the Auth ban additionally stops new logins.
    await rpc("platform_save_user", {
      p_user_id: user.id,
      p_full_name: user.full_name,
      p_active: on,
    });
    const { error } = await authAdmin().updateUserById(user.id, {
      ban_duration: on ? "none" : "876000h",
    });
    if (error) throw new AccessError("UNAVAILABLE", 503);
    return on ? "Usuario habilitado." : "Usuario bloqueado.";
  });
}
export async function resetMfaAction(userId: string): Promise<PlatformResult> {
  return attempt(async () => {
    const user = await managedUser(userId);
    const admin = authAdmin();
    const { data, error } = await admin.mfa.listFactors({ userId: user.id });
    if (error) throw new AccessError("UNAVAILABLE", 503);
    for (const factor of data.factors) {
      const result = await admin.mfa.deleteFactor({
        id: factor.id,
        userId: user.id,
      });
      if (result.error) throw new AccessError("UNAVAILABLE", 503);
    }
    return "Autenticador borrado. Entra sólo con su contraseña.";
  });
}
export async function saveBusinessAction(
  input: z.input<typeof businessInput>,
): Promise<PlatformResult> {
  return attempt(async () => {
    const value = businessInput.parse(input);
    await rpc("platform_save_business", {
      p_id: value.id,
      p_name: value.name,
      p_slug: value.slug,
      p_status: value.status,
    });
    return value.id ? "Negocio guardado." : "Negocio creado.";
  });
}

export async function setPublicPageAction(
  businessId: string,
  open: boolean,
): Promise<PlatformResult> {
  return attempt(async () => {
    await rpc("platform_set_public", {
      p_business_id: z.uuid().parse(businessId),
      p_open: z.boolean().parse(open),
    });
    return open ? "Página pública abierta." : "Página pública cerrada.";
  });
}
