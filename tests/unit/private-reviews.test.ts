import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { randomBytes } from "node:crypto";
const mocks = vi.hoisted(() => ({
  publicQuery: vi.fn(),
  query: vi.fn(),
  getUser: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/modules/public-booking/repository", () => ({
  publicQuery: mocks.publicQuery,
  PublicBookingError: class extends Error {
    constructor(
      public code: string,
      public status: number,
    ) {
      super(code);
    }
  },
}));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: async () => ({
    auth: { getUser: mocks.getUser },
    schema: () => ({ rpc: mocks.query }),
  }),
}));
import { handlePublicBooking } from "@/modules/public-booking/http";
import { PublicBookingError } from "@/modules/public-booking/repository";
import { issueChallenge } from "@/modules/public-booking/challenge";
import { handlePrivateReviews } from "@/modules/reviews/http";
import { reviewInput } from "@/modules/reviews/schemas";
const id = "7e000000-0000-4000-8000-000000000001",
  business = "1e000000-0000-4000-8000-000000000001",
  origin = "http://127.0.0.1:3333",
  slug = "review-fixture";
let signing: Buffer;
const management = {
  id,
  business_id: business,
  business_name: "Synthetic business",
  service_name: "Corte",
  staff_name: "Synthetic staff",
  price_cents: 1000,
  duration_minutes: 30,
  starts_at: "2026-12-03T10:00:00Z",
  ends_at: "2026-12-03T10:30:00Z",
  status: "confirmed",
  version: 1,
  timezone: "America/Argentina/Buenos_Aires",
  now: "2026-12-03T12:00:00Z",
  generation: 1,
  token_expires_at: "2027-01-01T00:00:00Z",
  can_cancel: false,
  can_reschedule: false,
};
beforeEach(() => {
  vi.resetAllMocks();
  signing = randomBytes(32);
  vi.stubEnv("PUBLIC_BOOKING_ENVIRONMENT", "discardable");
  vi.stubEnv("PUBLIC_BOOKING_TEST_ORIGIN", origin);
  vi.stubEnv("PUBLIC_BOOKING_NETWORK_MODE", "loopback-only");
  vi.stubEnv(
    "PUBLIC_BOOKING_TEST_CHALLENGE_KEY",
    signing.toString("base64url"),
  );
  vi.stubEnv(
    "PUBLIC_BOOKING_ENCRYPTION_KEYS",
    JSON.stringify({
      active: "test",
      keys: { test: randomBytes(32).toString("base64url") },
    }),
  );
  mocks.publicQuery.mockImplementation(async (statement: string) => {
    if (
      statement.includes("runtime_ready") ||
      statement.includes("public_quota")
    )
      return true;
    if (statement.includes("get_public_business")) return { id: business };
    if (statement.includes("public_review_status"))
      return { submitted: false, can_submit: true };
    if (statement.includes("public_read")) return management;
    if (statement.includes("submit_private_review"))
      return { id, submitted: true };
    throw Error("Unexpected fixture query");
  });
  mocks.getUser.mockResolvedValue({
    data: { user: { email_confirmed_at: "2026-01-01" } },
    error: null,
  });
});
afterEach(() => vi.unstubAllEnvs());
function request(
  body?: unknown,
  purpose: "review" | "cancel" = "review",
  match = '"1"',
) {
  return new Request(`${origin}/api/v1/public/${slug}/manage/${id}/review`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      Host: new URL(origin).host,
      Origin: origin,
      "X-Merivo-Public": "1",
      Cookie: `merivo_manage_${id}=${"r".repeat(43)}`,
      "Content-Type": "application/json",
      "Idempotency-Key": "9e000000-0000-4000-8000-000000000001",
      "If-Match": match,
      "X-Merivo-Challenge": issueChallenge(signing, slug, purpose, id),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}
describe("private customer reviews", () => {
  it("exposes only submission metadata on the public status endpoint", async () => {
    const response = await handlePublicBooking(request(), {
      slug,
      id,
      kind: "manage",
      action: "review",
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      submitted: false,
      can_submit: true,
    });
  });
  it("requires a review-bound challenge", async () => {
    const response = await handlePublicBooking(
      request({ rating: 5 }, "cancel"),
      { slug, id, kind: "manage", action: "review" },
    );
    expect(response.status).toBe(403);
    expect(
      mocks.publicQuery.mock.calls.some(([statement]) =>
        statement.includes("submit_private_review"),
      ),
    ).toBe(false);
  });
  it("validates capability before malformed If-Match", async () => {
    const original = mocks.publicQuery.getMockImplementation()!;
    mocks.publicQuery.mockImplementation(
      (statement: string, ...args: unknown[]) =>
        statement.includes("public_read")
          ? Promise.reject(new PublicBookingError("NOT_FOUND", 404))
          : original(statement, ...args),
    );
    expect(
      (
        await handlePublicBooking(request({ rating: 5 }, "review", "invalid"), {
          slug,
          id,
          kind: "manage",
          action: "review",
        })
      ).status,
    ).toBe(404);
  });
  it("returns no comment or stars in the submission receipt", async () => {
    const response = await handlePublicBooking(
      request({ rating: 4, comment: "Private opinion" }),
      { slug, id, kind: "manage", action: "review" },
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ id, submitted: true });
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(mocks.publicQuery).toHaveBeenLastCalledWith(
      expect.stringContaining("submit_private_review"),
      expect.arrayContaining([4, "Private opinion"]),
      expect.stringMatching(/^[a-f0-9-]{36}$/),
    );
  });
  it.each([0, 6, 1.5, "5", null])("rejects an invalid rating %s", (rating) => {
    expect(reviewInput.safeParse({ rating }).success).toBe(false);
  });
  it("bounds comments, rejects authority fields and preserves text for escaped rendering", () => {
    expect(
      reviewInput.safeParse({ rating: 5, comment: "x".repeat(2001) }).success,
    ).toBe(false);
    expect(
      reviewInput.safeParse({ rating: 5, actor_user_id: id }).success,
    ).toBe(false);
    expect(
      reviewInput.parse({ rating: 5, comment: "<script>not markup</script>" })
        .comment,
    ).toContain("<script>");
  });
  it("denies a barber from the administrative list", async () => {
    mocks.query.mockResolvedValue({
      error: { code: "PT403", message: "FORBIDDEN" },
    });
    const response = await handlePrivateReviews(
      new Request(`${origin}/reviews`, {
        headers: { Authorization: "Bearer synthetic" },
      }),
      business,
    );
    expect(response.status).toBe(403);
    expect(await response.text()).not.toContain("Private opinion");
  });
  it("authenticates before parsing the list cursor", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: {} });
    expect(
      (
        await handlePrivateReviews(
          new Request(`${origin}/reviews?limit=invalid`),
          business,
        )
      ).status,
    ).toBe(401);
    expect(mocks.query).not.toHaveBeenCalled();
  });
});
