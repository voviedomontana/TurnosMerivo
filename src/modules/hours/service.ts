import "server-only";
import { z } from "zod";
import { rpc } from "@/modules/auth/service";
import { hoursOverview } from "./schemas";

export async function readHours(businessId: string) {
  return hoursOverview.parse(
    await rpc("hours_overview", { p_business_id: businessId }),
  );
}
export async function pendingHours(businessId: string) {
  return z
    .number()
    .int()
    .parse(await rpc("pending_hours_count", { p_business_id: businessId }));
}
