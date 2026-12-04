import "server-only";
import { rpc } from "@/modules/auth/service";
import { privateReviewPage } from "./schemas";
export const listPrivateReviews = async (businessId: string) =>
  privateReviewPage.parse(
    await rpc("list_private_reviews_page", { p_business_id: businessId }),
  );
