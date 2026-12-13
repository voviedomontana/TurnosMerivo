import { z } from "zod";
import { AccessError, rpc, sessionClient } from "@/modules/auth/service";
import { getRequestId } from "@/lib/http/request-id";
import { businessReport, reportQuery } from "./schemas";
import { reportMessage } from "./service";

export async function handleReportRequest(
  request: Request,
  params: { businessId: string },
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
    const input = reportQuery.parse(
      Object.fromEntries(new URL(request.url).searchParams),
    );
    const report = businessReport.parse(
      await rpc(
        "business_report",
        {
          p_business_id: businessId,
          p_from: input.from ?? null,
          p_days: input.days,
        },
        bearer,
        client,
        trace,
      ),
    );
    return Response.json(report, { headers });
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
        title: reportMessage(safe),
        request_id: trace,
      },
      {
        status: safe.status,
        headers: { ...headers, "Content-Type": "application/problem+json" },
      },
    );
  }
}
