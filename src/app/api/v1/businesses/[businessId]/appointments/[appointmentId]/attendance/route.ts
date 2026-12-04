import { handleAttendanceRequest } from "@/modules/attendance/http";
type Context = {
  params: Promise<{ businessId: string; appointmentId: string }>;
};
export async function GET(request: Request, context: Context) {
  return handleAttendanceRequest(request, await context.params);
}
export async function POST(request: Request, context: Context) {
  return handleAttendanceRequest(request, await context.params);
}
