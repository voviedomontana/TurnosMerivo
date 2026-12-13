import "server-only";
import { AccessError, accessMessage, rpc } from "@/modules/auth/service";
import { encodeNoticeCursor, noticePage, noticePageRow } from "./schemas";

export function noticeMessage(error: unknown) {
  if (!(error instanceof AccessError)) return "No pudimos cargar los avisos.";
  const messages: Record<string, string> = {
    VALIDATION_ERROR: "Actualizá los avisos e intentá nuevamente.",
  };
  return messages[error.code] ?? accessMessage(error);
}

export const listInitialNotices = async (businessId: string) => {
  const row = noticePageRow.parse(
    await rpc("list_staff_notices", { p_business_id: businessId }),
  );
  return noticePage.parse({
    ...row,
    page: {
      has_more: row.page.has_more,
      next_cursor: row.page.next ? encodeNoticeCursor(row.page.next) : null,
    },
  });
};
