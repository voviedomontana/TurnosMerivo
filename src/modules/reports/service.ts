import "server-only";
import { AccessError, accessMessage, rpc } from "@/modules/auth/service";
import { businessReport } from "./schemas";

export function reportMessage(error: unknown) {
  if (!(error instanceof AccessError)) return "No pudimos cargar el reporte.";
  const messages: Record<string, string> = {
    VALIDATION_ERROR: "Revisá la fecha y el período del reporte.",
  };
  return messages[error.code] ?? accessMessage(error);
}

export const readBusinessReport = async (
  businessId: string,
  from: string | undefined,
  days: number,
) =>
  businessReport.parse(
    await rpc("business_report", {
      p_business_id: businessId,
      p_from: from ?? null,
      p_days: days,
    }),
  );
