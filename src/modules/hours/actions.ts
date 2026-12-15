"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { rpc } from "@/modules/auth/service";
import { failure, type ActionResult } from "@/modules/calendar/messages";
import { hoursChange, hoursResult, type HoursChange } from "./schemas";

function done(
  businessId: string,
  value: unknown,
  applied = "Horario guardado.",
): ActionResult {
  const result = hoursResult.parse(value);
  revalidatePath(`/app/${businessId}`, "layout");
  if (result.status === "pending")
    return {
      ok: true,
      message: "Enviado. Falta que lo apruebe el administrador.",
    };
  if (result.status === "discarded")
    return { ok: true, message: "Pedido descartado." };
  return {
    ok: true,
    message: result.outside
      ? `Guardado. Atención: ${result.outside === 1 ? "hay 1 turno agendado" : `hay ${result.outside} turnos agendados`} fuera del horario; revisalos en el calendario.`
      : applied,
  };
}
export async function saveHoursAction(
  businessId: string,
  staffId: string | null,
  change: HoursChange,
): Promise<ActionResult> {
  try {
    const { kind, data } = hoursChange.parse(change);
    const id = z.uuid().parse(businessId);
    return done(
      id,
      await rpc("save_hours", {
        p_business_id: id,
        p_staff_id: z.uuid().nullable().parse(staffId),
        p_kind: kind,
        p_data: data,
      }),
      kind === "block"
        ? "Horario bloqueado."
        : kind === "unblock"
          ? "Bloqueo quitado."
          : undefined,
    );
  } catch (error) {
    return failure(error);
  }
}
export async function decideHoursAction(
  businessId: string,
  requestId: string,
  approve: boolean,
): Promise<ActionResult> {
  try {
    const id = z.uuid().parse(businessId);
    return done(
      id,
      await rpc("decide_hours", {
        p_business_id: id,
        p_request_id: z.uuid().parse(requestId),
        p_approve: z.boolean().parse(approve),
      }),
    );
  } catch (error) {
    return failure(error);
  }
}
export async function approvalAction(
  businessId: string,
  required: boolean,
): Promise<ActionResult> {
  try {
    const id = z.uuid().parse(businessId);
    await rpc("set_hours_approval", {
      p_business_id: id,
      p_required: z.boolean().parse(required),
    });
    revalidatePath(`/app/${id}`, "layout");
    return { ok: true };
  } catch (error) {
    return failure(error);
  }
}
