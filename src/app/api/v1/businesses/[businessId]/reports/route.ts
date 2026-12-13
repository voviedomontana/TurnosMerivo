import { handleReportRequest } from "@/modules/reports/http";
export async function GET(
  request: Request,
  context: { params: Promise<{ businessId: string }> },
) {
  return handleReportRequest(request, await context.params);
}
