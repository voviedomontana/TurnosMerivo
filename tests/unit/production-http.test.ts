import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { randomBytes, randomUUID } from "node:crypto";
const mocks = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/modules/public-booking/repository", () => ({
  publicQuery: mocks.query,
  PublicBookingError: class extends Error {
    constructor(
      public code: string,
      public status: number,
    ) {
      super(code);
    }
  },
}));
import { handlePublicBooking } from "@/modules/public-booking/http";
import {
  issueChallenge,
  verifyChallenge,
} from "@/modules/public-booking/challenge";
const origin = "https://production-fixture.netlify.app",
  site = "79000000-0000-4000-8000-000000000002",
  ref = "bbbbbbbbbbbbbbbbbbbb";
const binding = { origin, siteId: site, projectRef: ref };
beforeEach(() => {
  vi.resetAllMocks();
  const key = () => randomBytes(32).toString("base64url");
  for (const [name, value] of Object.entries({
    PUBLIC_BOOKING_ENVIRONMENT: "production",
    PUBLIC_BOOKING_NETWORK_MODE: "netlify-direct",
    PUBLIC_BOOKING_ORIGIN: origin,
    SITE_ID: site,
    PUBLIC_BOOKING_NETLIFY_SITE_ID: site,
    SUPABASE_PROJECT_REF: ref,
    NEXT_PUBLIC_SUPABASE_URL: `https://${ref}.supabase.co`,
    VERCEL: "",
    MERIVO_NETLIFY_BUILD_SITE_ID: site,
    MERIVO_NETLIFY_BUILD_CONTEXT: "production",
    MERIVO_NETLIFY_BUILD_BRANCH: "codex/production-readiness",
    MERIVO_NETLIFY_BUILD_ORIGIN: origin,
    MERIVO_NETLIFY_BUILD_DATABASE_REF: ref,
    PUBLIC_BOOKING_TURNSTILE_SITE_KEY: "synthetic-public-turnstile",
    BOOKING_TURNSTILE_SECRET: "synthetic-private-turnstile",
    BOOKING_NETWORK_KEY: key(),
    BOOKING_CHALLENGE_KEY: key(),
    BOOKING_ENCRYPTION_KEYS: JSON.stringify({
      active: "v1",
      keys: { v1: key() },
    }),
    PUBLIC_BOOKING_PRIVACY_NOTICE_VERSION: "synthetic-v1",
    PUBLIC_BOOKING_PRIVACY_NOTICE_TEXT:
      "Synthetic notice only for isolated production HTTP regression; no real personal information.",
  }))
    vi.stubEnv(name, value);
  mocks.query.mockImplementation(
    async (statement: string, values: unknown[]) => {
      if (
        statement.includes("public_production_ready") ||
        statement.includes("public_quota")
      )
        return true;
      if (statement.includes("get_public_business"))
        return { id: "79000000-0000-4000-8000-000000000004" };
      if (statement.includes("public_issue_attempt"))
        return {
          id: values[1],
          expires_at: "2030-01-01T00:00:00Z",
          privacy_policy_version: "synthetic-v1",
          require_email: false,
        };
      throw Error("Unexpected synthetic query");
    },
  );
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
function request() {
  return new Request(origin + "/api/v1/public/merivo-fixture/attempts", {
    method: "POST",
    headers: {
      Host: new URL(origin).host,
      Origin: origin,
      "x-merivo-public": "1",
      "x-nf-client-connection-ip": "192.0.2.8",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ id: randomUUID() }),
  });
}
describe("production HTTP deployment and notice boundary", () => {
  it("delegates the original notice to SQL so a historical authorized replay is not rejected by a newer HTTP notice", async () => {
    const id = randomUUID(),
      attempt = randomUUID(),
      key = Buffer.from(process.env.BOOKING_CHALLENGE_KEY!, "base64url");
    const challenge = issueChallenge(key, "merivo-fixture", "create", id),
      proof = verifyChallenge(key, challenge, "merivo-fixture", "create", id);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json({
          success: true,
          hostname: new URL(origin).hostname,
          action: "create",
          cdata: proof.nonce,
          challenge_ts: new Date().toISOString(),
        }),
      ),
    );
    const original = mocks.query.getMockImplementation()!;
    mocks.query.mockImplementation(
      async (statement: string, values: unknown[], ...rest: unknown[]) =>
        statement.includes("public_create")
          ? {
              id,
              business_id: "79000000-0000-4000-8000-000000000004",
              status: "confirmed",
              version: 1,
              starts_at: "2030-01-01T12:00:00Z",
              ends_at: "2030-01-01T12:30:00Z",
              blocked_until: "2030-01-01T12:30:00Z",
              generation: 1,
              token_expires_at: values[7],
              envelope: JSON.parse(String(values[8])),
            }
          : original(statement, values, ...rest),
    );
    const response = await handlePublicBooking(
      new Request(origin + "/api/v1/public/merivo-fixture/appointments", {
        method: "POST",
        headers: {
          Host: new URL(origin).host,
          Origin: origin,
          "Content-Type": "application/json",
          "x-merivo-public": "1",
          "x-nf-client-connection-ip": "192.0.2.8",
          "Idempotency-Key": randomUUID(),
          "X-Merivo-Challenge": challenge,
          "X-Merivo-Human": "synthetic-unit-proof",
          Cookie: `merivo_attempt_${attempt}=${"a".repeat(43)}`,
        },
        body: JSON.stringify({
          id,
          attempt_id: attempt,
          staff_id: randomUUID(),
          service_id: randomUUID(),
          quote_id: randomUUID(),
          starts_at: "2030-01-01T12:00:00Z",
          customer: {
            full_name: "Synthetic original intention",
            phone_raw: "1144445555",
          },
          privacy_policy_version: "previous-notice-version",
        }),
      }),
      { slug: "merivo-fixture", kind: "create" },
    );
    expect(response.status).toBe(201);
    const call = mocks.query.mock.calls.find((c) =>
      c[0].includes("public_create"),
    );
    expect(JSON.parse(call![1][5]).privacy_policy_version).toBe(
      "previous-notice-version",
    );
  });
  it("forwards only the public deployment binding on every SQL request", async () => {
    const response = await handlePublicBooking(request(), {
      slug: "merivo-fixture",
      kind: "attempt",
    });
    expect(response.status).toBe(201);
    for (const call of mocks.query.mock.calls) expect(call[3]).toEqual(binding);
    expect(response.headers.get("set-cookie")).toMatch(
      /HttpOnly; SameSite=Lax; Secure/,
    );
  });
  it("does not issue a management cookie when the business notice differs", async () => {
    const original = mocks.query.getMockImplementation()!;
    mocks.query.mockImplementation(async (...args) => {
      const value = await original(...args);
      return args[0].includes("public_issue_attempt")
        ? { ...value, privacy_policy_version: "old-version" }
        : value;
    });
    const response = await handlePublicBooking(request(), {
      slug: "merivo-fixture",
      kind: "attempt",
    });
    expect(response.status).toBe(503);
    expect(response.headers.get("set-cookie")).toBeNull();
    expect((await response.json()).code).toBe("PRIVACY_NOTICE_UNAVAILABLE");
  });
  it("keeps writes closed when the database gate is disabled", async () => {
    mocks.query.mockResolvedValue(false);
    const response = await handlePublicBooking(request(), {
      slug: "merivo-fixture",
      kind: "attempt",
    });
    expect(response.status).toBe(503);
    expect(mocks.query).toHaveBeenCalledTimes(1);
  });
});
