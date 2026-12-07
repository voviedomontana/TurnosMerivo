import { z } from "zod";
import { readIfMatch } from "@/lib/http/if-match";
import { AccessError, rpc, sessionClient } from "@/modules/auth/service";
import { getRequestId } from "@/lib/http/request-id";
import { isSameOrigin } from "@/lib/http/origin";
import { readJsonBody } from "@/lib/http/body";
import {
  attendanceInput,
  attendanceItem,
  attendanceMatch,
  attendanceMetadata,
  attendancePage,
  attendanceQuery,
} from "./schemas";
import { attendanceMessage } from "./service";

export async function handleAttendanceRequest(
  request: Request,
  params: { businessId: string; appointmentId?: string },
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
    if (request.method !== "GET" && !bearer && !isSameOrigin(request))
      throw new AccessError("FORBIDDEN", 403);
    const client = await sessionClient(bearer, trace);
    const businessId = z.uuid().parse(params.businessId);
    const call = (name: string, args: Record<string, unknown>) =>
      rpc(name, { p_business_id: businessId, ...args }, bearer, client, trace);
    if (!params.appointmentId) {
      if (request.method !== "GET")
        throw new AccessError("VALIDATION_ERROR", 400);
      const input = attendanceQuery.parse(
        Object.fromEntries(new URL(request.url).searchParams),
      );
      return Response.json(
        attendancePage.parse(
          await call("list_attendance_page", {
            p_from: input.from ?? null,
            p_days: input.days,
            p_incidents: input.incidents === "true",
            p_limit: input.limit,
            p_cursor: input.cursor ?? null,
          }),
        ),
        { headers },
      );
    }
    const id = z.uuid().parse(params.appointmentId);
    // Authorize the target before parsing state-dependent preconditions.
    const current = attendanceItem.parse(
      await call("read_attendance", { p_id: id }),
    );
    if (request.method === "GET")
      return Response.json(current, {
        headers: {
          ...headers,
          ETag: `"${current.appointment_version}:${current.version}"`,
        },
      });
    const key = z.uuid().parse(request.headers.get("idempotency-key"));
    const match = readIfMatch(request.headers);
    const expected = match === null ? null : attendanceMatch.parse(match);
    const input = attendanceInput.parse(await readJsonBody(request));
    const result = attendanceMetadata.parse(
      await call("mark_attendance", {
        p_id: id,
        p_status: input.status,
        p_key: key,
        p_appointment_expected: expected?.[0] ?? null,
        p_expected: expected?.[1] ?? null,
        p_arrived_at: input.arrived_at ?? null,
        p_reason: input.reason ?? null,
      }),
    );
    return Response.json(result, {
      headers: {
        ...headers,
        ETag: `"${result.appointment_version}:${result.version}"`,
      },
    });
  } catch (error) {
    const safe =
      error instanceof AccessError
        ? error
        : error instanceof z.ZodError || error instanceof SyntaxError
          ? new AccessError("VALIDATION_ERROR", 400)
          : new AccessError("UNAVAILABLE", 503);
    return Response.json(
      {
        type: "about:blank",
        status: safe.status,
        code: safe.code,
        title: attendanceMessage(safe),
        request_id: trace,
      },
      {
        status: safe.status,
        headers: { ...headers, "Content-Type": "application/problem+json" },
      },
    );
  }
}
