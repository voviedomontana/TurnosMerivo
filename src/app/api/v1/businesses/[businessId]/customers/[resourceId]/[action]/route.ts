import { handleCustomerRequest } from "@/modules/customers/http";
import { handleCustomerHistoryRequest } from "@/modules/customers/history-http";

type Context = {
  params: Promise<{ businessId: string; resourceId: string; action: string }>;
};

export async function POST(request: Request, { params }: Context) {
  return handleCustomerRequest(request, await params);
}

export async function GET(request: Request, { params }: Context) {
  const resolved = await params;
  if (resolved.action !== "history")
    return new Response(null, { status: 405, headers: { Allow: "POST" } });
  return handleCustomerHistoryRequest(request, resolved);
}
