import { handleAttendanceRequest } from "@/modules/attendance/http";
export async function GET(
  request: Request,
  context: { params: Promise<{ businessId: string }> },
) {
  return handleAttendanceRequest(request, await context.params);
}
