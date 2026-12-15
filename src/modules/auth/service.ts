import "server-only";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { meSchema, memberSchema } from "./schemas";

export class AccessError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
  ) {
    super(code);
  }
}
export async function sessionClient(bearer?: string, requestId?: string) {
  const client = await createServerSupabaseClient(bearer, requestId);
  if (!client) throw new AccessError("UNAVAILABLE", 503);
  const { data, error } = await client.auth.getUser(bearer);
  if (error || !data.user?.email_confirmed_at)
    throw new AccessError("UNAUTHENTICATED", 401);
  return client;
}
export async function rpc(
  name: string,
  args: Record<string, unknown> = {},
  bearer?: string,
  verifiedClient?: Awaited<ReturnType<typeof sessionClient>>,
  requestId?: string,
) {
  const client = verifiedClient ?? (await sessionClient(bearer, requestId));
  const { data, error } = await client.schema("api").rpc(name, args);
  if (error) {
    const status = /^PT(400|401|403|404|409|412|428)$/.exec(error.code)?.[1];
    if (status) {
      throw new AccessError(error.message, Number(status));
    }
    if (error.code === "23514") throw new AccessError("INTERNAL_ERROR", 500);
    if (error.code === "23505")
      throw new AccessError("DUPLICATE_RESOURCE", 409);
    throw new AccessError("UNAVAILABLE", 503);
  }
  return data as unknown;
}
export async function getMe(bearer?: string, requestId?: string) {
  return meSchema.parse(await rpc("me", {}, bearer, undefined, requestId));
}
export async function listMembers(
  businessId: string,
  bearer?: string,
  requestId?: string,
) {
  return z
    .array(memberSchema)
    .parse(
      await rpc(
        "list_members",
        { p_business_id: businessId },
        bearer,
        undefined,
        requestId,
      ),
    );
}
export async function getAal() {
  const client = await sessionClient();
  const { data, error } =
    await client.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error) throw new AccessError("UNAVAILABLE", 503);
  return data?.currentLevel === "aal2" ? ("aal2" as const) : ("aal1" as const);
}
export const accessMessages: Record<string, string> = {
  INTERNAL_ERROR: "No pudimos completar la operación.",
  UNAVAILABLE:
    "El servicio no está disponible en este momento. Intentá nuevamente.",
  UNAUTHENTICATED: "Ingresá con tu cuenta para continuar.",
  MFA_REQUIRED: "Verificá tu autenticador para continuar.",
  FORBIDDEN: "Tu cuenta no tiene permiso para esta operación.",
  NOT_FOUND: "No encontramos ese registro.",
  LAST_OWNER: "No se puede quitar al último propietario activo.",
  DUPLICATE_RESOURCE: "Ese registro ya existe.",
  PRECONDITION_FAILED:
    "El registro cambió. Actualizá la página antes de volver a editar.",
  PRECONDITION_REQUIRED: "Actualizá la página para obtener la versión vigente.",
  IDEMPOTENCY_KEY_REUSED:
    "La solicitud ya se usó con otros datos. Actualizá la página.",
};
export function accessMessage(error: unknown) {
  return error instanceof AccessError
    ? (accessMessages[error.code] ?? "No pudimos completar la operación.")
    : "Revisá los datos e intentá nuevamente.";
}
