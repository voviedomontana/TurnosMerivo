import { afterEach, expect, it, vi } from "vitest";
import { publicCommand } from "@/modules/public-booking/client";
afterEach(() => vi.unstubAllGlobals());
it("sends the same resource version through both headers with a separate idempotency key", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ challenge: "synthetic-proof" }))
    .mockResolvedValueOnce(Response.json({ version: 8 }));
  vi.stubGlobal("fetch", fetcher);
  await publicCommand(
    "/api/v1/public/fixture",
    "cancel",
    "fixture-id",
    "/manage/fixture-id/cancel",
    { reason: null },
    "intent-key",
    7,
  );
  const options = fetcher.mock.calls[1][1];
  expect(new Headers(options?.headers).get("if-match")).toBe('"7"');
  expect(new Headers(options?.headers).get("x-merivo-if-match")).toBe('"7"');
  expect(new Headers(options?.headers).get("idempotency-key")).toBe(
    "intent-key",
  );
});
