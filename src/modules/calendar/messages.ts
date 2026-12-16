import { AccessError, accessMessage } from "@/modules/auth/service";

const messages: Record<string, string> = {
  SLOT_TAKEN: "Ese horario ya está ocupado. Elegí otro.",
  WALK_IN_BUSY:
    "Ahora no entra: se superpone con otro turno. Usá «Nuevo turno» para elegir otra hora.",
  OUTSIDE_HOURS: "Ese horario está fuera de la jornada del barbero.",
  PAST_DATE: "Elegí una fecha de hoy en adelante.",
  STAFF_INACTIVE: "Ese barbero está inactivo.",
  SERVICE_NOT_AVAILABLE: "Ese barbero no hace ese servicio.",
  CUSTOMER_REQUIRED: "Escribí el nombre del cliente.",
  ALREADY_MARKED:
    "El turno ya tiene la asistencia marcada. Deshacela para poder cambiarlo.",
  APPOINTMENT_STATE_CONFLICT: "Ese turno ya no se puede cambiar.",
  ATTENDANCE_NOT_STARTED:
    "Todavía no es la hora del turno. Marcalo cuando empiece.",
  VISIT_NOT_OPEN:
    "Para finalizarlo, el cliente tiene que estar marcado como que asistió hoy.",
  TOO_MANY_REQUESTS:
    "Tenés demasiados cambios esperando aprobación. Pedile al administrador que los revise.",
  ALREADY_DECIDED: "Ese pedido ya fue resuelto.",
  VALIDATION_ERROR: "Revisá los datos ingresados.",
  NOT_FOUND: "No encontramos ese registro. Actualizá la página.",
  PRECONDITION_FAILED: "El turno cambió recién. Actualizá la página.",
};
export type ActionResult =
  | { ok: true; message?: string }
  | { ok: false; message: string; code?: string };

/** Domain errors become a short explanation; anything else stays generic. */
export function failure(error: unknown): ActionResult {
  return error instanceof AccessError
    ? {
        ok: false,
        code: error.code,
        message: messages[error.code] ?? accessMessage(error),
      }
    : { ok: false, message: accessMessage(error) };
}
