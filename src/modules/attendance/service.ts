import "server-only";
import { AccessError, accessMessage, rpc } from "@/modules/auth/service";
import { attendancePage } from "./schemas";

export const listInitialAttendance = async (businessId: string) =>
  attendancePage.parse(
    await rpc("list_attendance_page", { p_business_id: businessId }),
  );

export function attendanceMessage(error: unknown) {
  if (!(error instanceof AccessError))
    return "No pudimos registrar la asistencia.";
  const messages: Record<string, string> = {
    ATTENDANCE_STATE_CONFLICT:
      "El turno está cancelado. Su asistencia no se puede modificar.",
    ATTENDANCE_NOT_STARTED:
      "Todavía no comenzó el turno. No se puede marcar una ausencia.",
    CORRECTION_REASON_REQUIRED: "Indicá el motivo para corregir el registro.",
    PRECONDITION_FAILED:
      "El turno o su asistencia cambiaron. Actualizá el listado antes de continuar.",
    PRECONDITION_REQUIRED:
      "Actualizá el listado para obtener la versión del turno y su asistencia.",
    VALIDATION_ERROR:
      "Revisá el estado y la hora de llegada. No puede ser una hora futura.",
  };
  return messages[error.code] ?? accessMessage(error);
}
