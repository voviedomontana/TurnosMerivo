import { handleNoticeRequest } from "@/modules/notices/http";
export async function GET(
  request: Request,
  context: { params: Promise<{ businessId: string }> },
) {
  return handleNoticeRequest(request, await context.params, "unread-count");
}
