import { z } from "zod";
import { AccessError, rpc, sessionClient } from "@/modules/auth/service";
import { getRequestId } from "@/lib/http/request-id";
import { isSameOrigin } from "@/lib/http/origin";
import { readJsonBody } from "@/lib/http/body";
import {
  decodeNoticeCursor,
  encodeNoticeCursor,
  markReadInput,
  markReadResult,
  noticePage,
  noticePageRow,
  noticeQuery,
  unreadNotices,
} from "./schemas";
import { noticeMessage } from "./service";

export type NoticeAction = "list" | "unread-count" | "read";

export async function handleNoticeRequest(
  request: Request,
  params: { businessId: string },
  action: NoticeAction,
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
    const write = action === "read";
    if ((request.method === "POST") !== write)
      throw new AccessError("VALIDATION_ERROR", 400);
    if (write && !bearer && !isSameOrigin(request))
      throw new AccessError("FORBIDDEN", 403);
    const client = await sessionClient(bearer, trace);
    const businessId = z.uuid().parse(params.businessId);
    const call = (name: string, args: Record<string, unknown> = {}) =>
      rpc(name, { p_business_id: businessId, ...args }, bearer, client, trace);
    if (action === "unread-count")
      return Response.json(
        unreadNotices.parse(await call("staff_notice_unread_count")),
        { headers },
      );
    if (action === "read") {
      const input = markReadInput.parse(await readJsonBody(request));
      return Response.json(
        markReadResult.parse(
          await call("mark_staff_notices_read", { p_until: input.until }),
        ),
        { headers },
      );
    }
    const input = noticeQuery.parse(
      Object.fromEntries(new URL(request.url).searchParams),
    );
    const cursor = input.cursor ? decodeNoticeCursor(input.cursor) : null;
    const row = noticePageRow.parse(
      await call("list_staff_notices", {
        p_limit: input.limit,
        p_before: cursor?.before ?? null,
        p_before_id: cursor?.before_id ?? null,
      }),
    );
    return Response.json(
      noticePage.parse({
        ...row,
        page: {
          has_more: row.page.has_more,
          next_cursor: row.page.next ? encodeNoticeCursor(row.page.next) : null,
        },
      }),
      { headers },
    );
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
        title: noticeMessage(safe),
        request_id: trace,
      },
      {
        status: safe.status,
        headers: { ...headers, "Content-Type": "application/problem+json" },
      },
    );
  }
}
