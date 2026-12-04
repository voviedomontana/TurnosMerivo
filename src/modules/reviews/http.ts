import { z } from "zod";
import { getRequestId } from "@/lib/http/request-id";
import {
  AccessError,
  accessMessage,
  rpc,
  sessionClient,
} from "@/modules/auth/service";
import { privateReviewPage } from "./schemas";
export async function handlePrivateReviews(
  request: Request,
  businessId: string,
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
    const id = z.uuid().parse(businessId);
    const query = z
      .object({
        limit: z.coerce.number().int().min(1).max(200).default(50),
        cursor: z
          .string()
          .min(1)
          .max(1024)
          .regex(/^[A-Za-z0-9_-]+$/)
          .optional(),
      })
      .strict()
      .parse(Object.fromEntries(new URL(request.url).searchParams));
    const result = privateReviewPage.parse(
      await rpc(
        "list_private_reviews_page",
        {
          p_business_id: id,
          p_limit: query.limit,
          p_cursor: query.cursor ?? null,
        },
        bearer,
        client,
        trace,
      ),
    );
    return Response.json(result, { headers });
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
        title: accessMessage(safe),
        request_id: trace,
      },
      {
        status: safe.status,
        headers: { ...headers, "Content-Type": "application/problem+json" },
      },
    );
  }
}
