"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ActionState } from "./actions";

const emailSchema = z.email().max(254);
const receipt =
  "Si existe una cuenta para ese email, recibirás un código. Revisá también spam. Si no llega, esperá antes de solicitar otro o contactá al administrador.";

export async function requestRecoveryAction(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const input = emailSchema.safeParse(form.get("email"));
  if (!input.success) return { message: "Ingresá un email válido." };
  try {
    const client = await createServerSupabaseClient();
    // Provider throttling and failures must not reveal whether an account exists.
    // No caller-controlled redirect, admin key, account lookup or automatic retry.
    if (client) await client.auth.resetPasswordForEmail(input.data);
  } catch {
    /* Never include provider diagnostics, email addresses or tokens in feedback. */
  }
  return { message: receipt };
}

export async function verifyRecoveryAction(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const input = z
    .object({ email: emailSchema, token: z.string().regex(/^\d{6}$/) })
    .safeParse({ email: form.get("email"), token: form.get("code") });
  if (!input.success)
    return { message: "Ingresá tu email y el código de 6 dígitos." };
  try {
    const client = await createServerSupabaseClient();
    if (!client)
      return {
        message: "La recuperación no está disponible. Intentá más tarde.",
      };
    const { error } = await client.auth.verifyOtp({
      ...input.data,
      type: "recovery",
    });
    if (error)
      return {
        message:
          "El código no es válido o venció. Solicitá uno nuevo si es necesario.",
      };
  } catch {
    return { message: "No pudimos verificar el código. Intentá nuevamente." };
  }
  // This marker changes presentation only; the password action rechecks identity/MFA.
  redirect("/seguridad?recovery=1");
}
