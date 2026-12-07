import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ session: vi.fn(), rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/modules/auth/service", () => ({
  sessionClient: mocks.session,
  rpc: mocks.rpc,
  accessMessage: () => "Synthetic safe access error",
  AccessError: class extends Error {
    constructor(
      public code: string,
      public status: number,
    ) {
      super(code);
    }
  },
}));
import { AccessError } from "@/modules/auth/service";
import { handleAppointmentRequest } from "@/modules/appointments/http";
const businessId = "6900a7eb-b40b-420d-a283-d3ad1827b6cb";
const id = "7900a7eb-b40b-420d-a283-d3ad1827b6cb";
const client = {};
beforeEach(() => {
  vi.resetAllMocks();
  mocks.session.mockResolvedValue(client);
  for (const [key, value] of Object.entries({
    SITE_ID: businessId,
    PUBLIC_BOOKING_NETLIFY_SITE_ID: businessId,
    MERIVO_NETLIFY_BUILD_SITE_ID: businessId,
    MERIVO_NETLIFY_BUILD_CONTEXT: "branch-deploy",
    MERIVO_NETLIFY_BUILD_BRANCH: "codex/netlify-readiness",
    MERIVO_NETLIFY_BUILD_ORIGIN:
      "https://codex-netlify-readiness--test.netlify.app",
    PUBLIC_BOOKING_ORIGIN: "https://codex-netlify-readiness--test.netlify.app",
    PUBLIC_BOOKING_ENVIRONMENT: "staging",
    PUBLIC_BOOKING_NETWORK_MODE: "netlify-direct",
    VERCEL: "",
  }))
    vi.stubEnv(key, value);
});
afterEach(() => vi.unstubAllEnvs());
function request(headers: Record<string, string>) {
  return new Request(
    "https://codex-netlify-readiness--test.netlify.app/api/test",
    {
      method: "POST",
      headers: {
        Authorization: "Bearer synthetic",
        "Content-Type": "application/json",
        "Idempotency-Key": "8900a7eb-b40b-420d-a283-d3ad1827b6cb",
        ...headers,
      },
      body: JSON.stringify({ reason: null }),
    },
  );
}
const params = { businessId, appointmentId: id, action: "cancel" };
describe("Netlify duplicate precondition at the authenticated handler", () => {
  it("passes the caller version to SQL instead of looking up a current version", async () => {
    mocks.rpc.mockResolvedValue({
      id,
      business_id: businessId,
      status: "cancelled",
      version: 3,
      starts_at: "2026-12-09T12:00:00Z",
      ends_at: "2026-12-09T12:30:00Z",
      blocked_until: "2026-12-09T12:30:00Z",
    });
    const response = await handleAppointmentRequest(
      request({ "X-Merivo-If-Match": '"2"' }),
      params,
    );
    expect(response.status).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith(
      "manage_appointment",
      expect.objectContaining({ p_expected: 2 }),
      "synthetic",
      client,
      expect.any(String),
    );
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
  it.each([
    ["PRECONDITION_REQUIRED", 428, {}],
    ["PRECONDITION_FAILED", 412, { "X-Merivo-If-Match": '"1"' }],
  ] as const)("preserves %s from SQL", async (code, status, headers) => {
    mocks.rpc.mockRejectedValue(new AccessError(code, status));
    const response = await handleAppointmentRequest(request(headers), params);
    expect(response.status).toBe(status);
    expect((await response.json()).code).toBe(code);
  });
  it("rejects disagreement without invoking a mutation", async () => {
    const response = await handleAppointmentRequest(
      request({ "If-Match": '"2"', "X-Merivo-If-Match": '"3"' }),
      params,
    );
    expect(response.status).toBe(400);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("authenticates before evaluating conflicting preconditions", async () => {
    mocks.session.mockRejectedValue(new AccessError("UNAUTHENTICATED", 401));
    const response = await handleAppointmentRequest(
      request({ "If-Match": '"2"', "X-Merivo-If-Match": '"3"' }),
      params,
    );
    expect(response.status).toBe(401);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
