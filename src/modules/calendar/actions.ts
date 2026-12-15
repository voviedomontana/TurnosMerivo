"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { rpc } from "@/modules/auth/service";
import { localPromotionInstant as localInstant } from "@/modules/services/promotions";
import { failure, type ActionResult } from "./messages";
import {
  bookInput,
  cancelInput,
  customerOptions,
  moveInput,
  visitInput,
  walkInInput,
  type CustomerOption,
} from "./schemas";

async function run(
  businessId: string,
  name: string,
  args: Record<string, unknown>,
): Promise<ActionResult> {
  await rpc(name, { p_business_id: businessId, ...args });
  revalidatePath(`/app/${businessId}`);
  return { ok: true };
}
export async function bookAction(
  input: z.input<typeof bookInput>,
): Promise<ActionResult> {
  try {
    const value = bookInput.parse(input);
    return await run(value.businessId, "calendar_book", {
      p_id: value.id,
      p_staff_id: value.staffId,
      p_service_id: value.serviceId,
      p_date: value.date,
      p_minute: value.minute,
      p_customer_id: value.customerId,
      p_customer_name: value.customerName,
      p_customer_phone: value.customerPhone,
      p_outside_hours: value.outsideHours,
    });
  } catch (error) {
    return failure(error);
  }
}
export async function walkInAction(
  input: z.input<typeof walkInInput>,
): Promise<ActionResult> {
  try {
    const value = walkInInput.parse(input);
    return await run(value.businessId, "calendar_walk_in", {
      p_id: value.id,
      p_staff_id: value.staffId,
      p_service_id: value.serviceId,
    });
  } catch (error) {
    return failure(error);
  }
}
export async function moveAction(
  input: z.input<typeof moveInput>,
): Promise<ActionResult> {
  try {
    const value = moveInput.parse(input);
    return await run(value.businessId, "calendar_move", {
      p_id: value.id,
      p_staff_id: value.staffId,
      p_date: value.date,
      p_minute: value.minute,
      p_outside_hours: value.outsideHours,
    });
  } catch (error) {
    return failure(error);
  }
}
export async function cancelAction(
  input: z.input<typeof cancelInput>,
): Promise<ActionResult> {
  try {
    const value = cancelInput.parse(input);
    return await run(value.businessId, "calendar_cancel", { p_id: value.id });
  } catch (error) {
    return failure(error);
  }
}
export async function visitAction(
  input: z.input<typeof visitInput>,
): Promise<ActionResult> {
  try {
    const value = visitInput.parse(input);
    return await run(value.businessId, "mark_visit", {
      p_id: value.id,
      p_visit: value.visit,
      p_arrived_at: value.arrival
        ? localInstant(value.arrival.local, value.arrival.timezone)
        : null,
    });
  } catch (error) {
    return failure(error);
  }
}
export async function searchCustomersAction(
  businessId: string,
  query: string,
): Promise<CustomerOption[]> {
  try {
    return customerOptions.parse(
      await rpc("calendar_customers", {
        p_business_id: z.uuid().parse(businessId),
        p_query: z.string().max(120).parse(query),
      }),
    );
  } catch {
    // Suggestions are optional: the booking form works without them.
    return [];
  }
}
