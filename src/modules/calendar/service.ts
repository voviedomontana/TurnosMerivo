import "server-only";
import { rpc } from "@/modules/auth/service";
import { calendarSchema } from "./schemas";

export async function readCalendar(
  businessId: string,
  from: string | null,
  days: number,
) {
  return calendarSchema.parse(
    await rpc("calendar", {
      p_business_id: businessId,
      p_from: from,
      p_days: days,
    }),
  );
}
