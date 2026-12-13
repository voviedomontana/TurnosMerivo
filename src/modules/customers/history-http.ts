import { z } from "zod";
import { AccessError, rpc, sessionClient } from "@/modules/auth/service";
import { getRequestId } from "@/lib/http/request-id";
import {
  customerHistory,
  customerHistoryRow,
  decodeHistoryCursor,
  encodeHistoryCursor,
  historyQuery,
} from "./history";
import { customerMessage } from "./service";

// Read-only: GET only, so no same-origin requirement for cookie sessions.
export async function handleCustomerHistoryRequest(
  request: Request,
  params: { businessId: string; resourceId: string },
) {
  const trace = getRequestId(request.headers.get("x-request-id"));
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Request-Id": trace,
  };
  try {
    const raw = request.headers.get("authorization");
    const bearer = raw
      ? z
          .string()
          .regex(/^Bearer [A-Za-z0-9._-]+$/)
          .parse(raw)
          .slice(7)
      : undefined;
    const client = await sessionClient(bearer, trace);
    const businessId = z.uuid().parse(params.businessId);
    const customerId = z.uuid().parse(params.resourceId);
    const input = historyQuery.parse(
      Object.fromEntries(new URL(request.url).searchParams),
    );
    let cursor: ReturnType<typeof decodeHistoryCursor> | null = null;
    if (input.cursor) {
      try {
        cursor = decodeHistoryCursor(input.cursor);
      } catch {
        throw new AccessError("VALIDATION_ERROR", 400);
      }
    }
    const row = customerHistoryRow.parse(
      await rpc(
        "customer_history",
        {
          p_business_id: businessId,
          p_customer_id: customerId,
          p_limit: input.limit,
          p_before: cursor?.before ?? null,
          p_before_id: cursor?.before_id ?? null,
        },
        bearer,
        client,
        trace,
      ),
    );
    return Response.json(
      customerHistory.parse({
        ...row,
        page: {
          has_more: row.page.has_more,
          next_cursor: row.page.next
            ? encodeHistoryCursor(row.page.next)
            : null,
        },
      }),
      { headers },
    );
  } catch (error) {
    const safe =
      error instanceof AccessError
        ? error
        : error instanceof z.ZodError
          ? new AccessError("VALIDATION_ERROR", 400)
          : new AccessError("UNAVAILABLE", 503);
    return Response.json(
      {
        type: "about:blank",
        status: safe.status,
        code: safe.code,
        title: customerMessage(safe),
        request_id: trace,
      },
      {
        status: safe.status,
        headers: { ...headers, "Content-Type": "application/problem+json" },
      },
    );
  }
}
