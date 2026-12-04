import { handlePrivateReviews } from "@/modules/reviews/http";
export async function GET(
  request: Request,
  context: { params: Promise<{ businessId: string }> },
) {
  return handlePrivateReviews(request, (await context.params).businessId);
}
