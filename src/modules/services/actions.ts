"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getRequestId } from "@/lib/http/request-id";
import { rpc } from "@/modules/auth/service";
import { staffInput } from "@/modules/staff/schemas";
import { moneyToCents, serviceInput } from "./schemas";
import { catalogMessage, readCatalog } from "./catalog";
import { localPromotionInstant } from "./promotions";
export type CatalogActionState = {
  message?: string;
  request_id?: string;
  success?: boolean;
};
function base(form: FormData) {
  return {
    businessId: z.uuid().parse(form.get("businessId")),
    id: z.uuid().parse(form.get("id")),
    key: z.uuid().parse(form.get("key")),
    action: z
      .enum(["create", "update", "archive", "restore"])
      .parse(form.get("action")),
    expected: form.get("version")
      ? z.coerce.number().int().positive().parse(form.get("version"))
      : null,
  };
}
async function write(
  form: FormData,
  kind: "staff" | "service",
  data: unknown,
  trace: string,
) {
  const value = base(form);
  await rpc(
    "write_catalog",
    {
      p_business_id: value.businessId,
      p_kind: kind,
      p_id: value.id,
      p_action: value.action,
      p_data: data,
      p_key: value.key,
      p_expected: value.expected,
    },
    undefined,
    undefined,
    trace,
  );
  revalidatePath(`/app/${value.businessId}/profesionales`);
  revalidatePath(`/app/${value.businessId}/servicios`);
}
export async function saveServiceAction(
  _: CatalogActionState,
  form: FormData,
): Promise<CatalogActionState> {
  const trace = getRequestId();
  try {
    let promotion = {};
    if (form.get("promotion_fields_present") === "1") {
      const catalog = await readCatalog(z.uuid().parse(form.get("businessId")));
      if (catalog.pricing_version < 2)
        throw new Error("PROMOTIONS_UNAVAILABLE");
      promotion =
        form.get("promotion_enabled") === "on"
          ? {
              promotion_price_cents: moneyToCents(form.get("promotion_price")),
              promotion_starts_at: localPromotionInstant(
                z.string().parse(form.get("promotion_start")),
                catalog.timezone,
              ),
              promotion_ends_at: localPromotionInstant(
                z.string().parse(form.get("promotion_end")),
                catalog.timezone,
              ),
            }
          : {
              promotion_price_cents: null,
              promotion_starts_at: null,
              promotion_ends_at: null,
            };
    }
    const data = serviceInput.parse({
      ...promotion,
      name: form.get("name"),
      description: form.get("description") || null,
      category: form.get("category") || null,
      price_cents: moneyToCents(form.get("price")),
      duration_minutes: Number(form.get("duration_minutes")),
      buffer_minutes: Number(form.get("buffer_minutes")),
      active: form.get("active") === "on",
      sort_order: Number(form.get("sort_order")),
    });
    await write(form, "service", data, trace);
    if (form.get("action") === "create" && form.get("whole_team") === "on")
      await rpc("assign_service_to_team", {
        p_business_id: form.get("businessId"),
        p_service_id: form.get("id"),
      });
    return { message: "Servicio guardado.", success: true, request_id: trace };
  } catch (error) {
    return { message: catalogMessage(error), request_id: trace };
  }
}
export async function saveStaffAction(
  _: CatalogActionState,
  form: FormData,
): Promise<CatalogActionState> {
  const trace = getRequestId();
  try {
    const assignments = form.getAll("service_ids").map((raw) => {
      const id = z.uuid().parse(raw),
        price = form.get(`price_${id}`),
        duration = form.get(`duration_${id}`);
      return {
        service_id: id,
        price_override_cents: price ? moneyToCents(price) : null,
        duration_override_minutes: duration ? Number(duration) : null,
      };
    });
    const data = staffInput.parse({
      display_name: form.get("display_name"),
      bio: form.get("bio") || null,
      member_id: form.get("member_id") || null,
      active: form.get("active") === "on",
      accepts_online: form.get("accepts_online") === "on",
      sort_order: Number(form.get("sort_order")),
      assignments,
    });
    await write(form, "staff", data, trace);
    return {
      message: "Profesional guardado.",
      success: true,
      request_id: trace,
    };
  } catch (error) {
    return { message: catalogMessage(error), request_id: trace };
  }
}
export async function catalogStateAction(
  _: CatalogActionState,
  form: FormData,
): Promise<CatalogActionState> {
  const trace = getRequestId();
  try {
    const action = z.enum(["archive", "restore"]).parse(form.get("action"));
    await write(
      form,
      z.enum(["staff", "service"]).parse(form.get("kind")),
      {},
      trace,
    );
    return {
      message:
        action === "archive"
          ? "Registro archivado. Su historial se conserva."
          : "Registro restaurado.",
      success: true,
      request_id: trace,
    };
  } catch (error) {
    return { message: catalogMessage(error), request_id: trace };
  }
}
