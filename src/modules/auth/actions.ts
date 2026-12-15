"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { accessMessage, AccessError, sessionClient } from "./service";
import { credentialsSchema } from "./schemas";

export type ActionState = {
  message?: string;
  qr?: string;
  secret?: string;
  factorId?: string;
};
export async function loginAction(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  try {
    const input = credentialsSchema.parse({
      email: form.get("email"),
      password: form.get("password"),
    });
    const client = await createServerSupabaseClient();
    if (!client) throw new AccessError("UNAVAILABLE", 503);
    const { error } = await client.auth.signInWithPassword(input);
    if (error)
      return {
        message: "Email o contraseña incorrectos.",
      };
  } catch (error) {
    return { message: accessMessage(error) };
  }
  redirect("/app");
}
export async function logoutAction(form: FormData) {
  const client = await createServerSupabaseClient();
  if (client) {
    const { error } = await client.auth.signOut({
      scope: form.get("scope") === "global" ? "global" : "local",
    });
    if (error) redirect("/seguridad?error=logout");
  }
  redirect("/login");
}
export async function enrollAction(): Promise<ActionState> {
  try {
    const client = await sessionClient();
    const { data: factors, error: listError } =
      await client.auth.mfa.listFactors();
    if (listError) throw new AccessError("UNAVAILABLE", 503);
    if (factors.totp.some((f) => f.status === "verified"))
      return { message: "Ya tenés un factor verificado. Ingresá su código." };
    for (const factor of factors.all.filter((f) => f.status === "unverified")) {
      const { error } = await client.auth.mfa.unenroll({ factorId: factor.id });
      if (error) throw new AccessError("UNAVAILABLE", 503);
    }
    const { data, error } = await client.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: "Merivo",
      issuer: "Merivo",
    });
    if (error) throw new AccessError("UNAVAILABLE", 503);
    return {
      qr: data.totp.qr_code,
      secret: data.totp.secret,
      factorId: data.id,
    };
  } catch (error) {
    return { message: accessMessage(error) };
  }
}
export async function verifyAction(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  try {
    const factorId = z.uuid().parse(form.get("factorId"));
    const code = z
      .string()
      .regex(/^\d{6}$/)
      .parse(form.get("code"));
    const client = await sessionClient();
    const { error } = await client.auth.mfa.challengeAndVerify({
      factorId,
      code,
    });
    if (error)
      return {
        message: "El código no es válido o venció. Probá con el código actual.",
      };
  } catch (error) {
    return { message: accessMessage(error) };
  }
  redirect("/app");
}
export async function passwordAction(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  try {
    const password = z.string().min(10).max(128).parse(form.get("password"));
    const client = await sessionClient();
    const { data: factors, error: factorError } =
      await client.auth.mfa.listFactors();
    if (factorError || !factors) throw new AccessError("UNAVAILABLE", 503);
    if (factors.all.some((factor) => factor.status === "verified")) {
      const { data: assurance, error: assuranceError } =
        await client.auth.mfa.getAuthenticatorAssuranceLevel();
      if (assuranceError || !assurance)
        throw new AccessError("UNAVAILABLE", 503);
      if (assurance.currentLevel !== "aal2")
        return {
          message:
            "Verificá tu código del autenticador antes de cambiar la contraseña.",
        };
    }
    const { error } = await client.auth.updateUser({ password });
    if (error)
      return {
        message:
          "No pudimos actualizar la contraseña. Revisá que cumpla los requisitos.",
      };
    return { message: "Contraseña actualizada." };
  } catch (error) {
    return { message: accessMessage(error) };
  }
}
