import { beforeEach, describe, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({ getUser: vi.fn(), query: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: async () => ({
    auth: { getUser: mock.getUser },
    schema: () => ({ rpc: mock.query }),
  }),
}));
import { handleAttendanceRequest } from "@/modules/attendance/http";
import { attendanceInput, attendanceMatch } from "@/modules/attendance/schemas";
const businessId = "1b000000-0000-4000-8000-000000000001";
const appointmentId = "7b000000-0000-4000-8000-000000000001";
const key = "8b000000-0000-4000-8000-000000000001";
const current = {
  id: appointmentId,
  appointment_version: 1,
  appointment_status: "confirmed",
  version: 0,
  starts_at: "2026-12-03T10:00:00Z",
  scheduled_start_at: "2026-12-03T10:00:00Z",
  status: "unmarked",
  arrived_at: null,
  updated_at: null,
  late: false,
  delay_minutes: null,
  customer_name: "Synthetic customer",
  staff_name: "Synthetic staff",
  service_name: "Corte",
};
const request = (
  body: unknown = { status: "arrived" },
  match: string | null = '"1:0"',
) =>
  new Request("http://localhost/attendance", {
    method: "POST",
    headers: {
      Authorization: "Bearer fixture-token",
      "Content-Type": "application/json",
      "Idempotency-Key": key,
      ...(match === null ? {} : { "If-Match": match }),
    },
    body: JSON.stringify(body),
  });
beforeEach(() => {
  vi.resetAllMocks();
  mock.getUser.mockResolvedValue({
    data: { user: { email_confirmed_at: "2026-01-01" } },
    error: null,
  });
  mock.query.mockResolvedValue({ data: current, error: null });
});
describe("attendance HTTP boundary", () => {
  it("authenticates before parsing preconditions", async () => {
    mock.getUser.mockResolvedValue({ data: { user: null }, error: {} });
    expect(
      (
        await handleAttendanceRequest(request({}, "invalid"), {
          businessId,
          appointmentId,
        })
      ).status,
    ).toBe(401);
    expect(mock.query).not.toHaveBeenCalled();
  });
  it("authorizes the linked appointment before parsing preconditions", async () => {
    mock.query.mockResolvedValue({
      error: { code: "PT404", message: "NOT_FOUND" },
    });
    expect(
      (
        await handleAttendanceRequest(request({}, "invalid"), {
          businessId,
          appointmentId,
        })
      ).status,
    ).toBe(404);
    expect(mock.query).toHaveBeenCalledTimes(1);
  });
  it("passes missing composite preconditions to SQL for an authorized 428", async () => {
    mock.query.mockResolvedValueOnce({ data: current }).mockResolvedValueOnce({
      error: { code: "PT428", message: "PRECONDITION_REQUIRED" },
    });
    expect(
      (
        await handleAttendanceRequest(request(undefined, null), {
          businessId,
          appointmentId,
        })
      ).status,
    ).toBe(428);
    expect(mock.query).toHaveBeenLastCalledWith(
      "mark_attendance",
      expect.objectContaining({
        p_expected: null,
        p_appointment_expected: null,
      }),
    );
  });
  it("returns a composite ETag and no personal fields in mutation metadata", async () => {
    mock.query.mockResolvedValueOnce({ data: current }).mockResolvedValueOnce({
      data: {
        ...current,
        status: "arrived",
        version: 1,
        arrived_at: current.starts_at,
        updated_at: current.starts_at,
        delay_minutes: 0,
      },
    });
    const response = await handleAttendanceRequest(request(), {
      businessId,
      appointmentId,
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("etag")).toBe('"1:1"');
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("x-request-id")).toMatch(/^[a-f0-9-]{36}$/);
    expect(await response.text()).not.toContain("Synthetic customer");
    expect(mock.query).toHaveBeenLastCalledWith(
      "mark_attendance",
      expect.objectContaining({
        p_expected: 0,
        p_appointment_expected: 1,
        p_key: key,
      }),
    );
  });
  it.each([
    ["PT409", "IDEMPOTENCY_KEY_REUSED", 409],
    ["PT412", "PRECONDITION_FAILED", 412],
    ["PT403", "MFA_REQUIRED", 403],
    ["23514", "private check", 500],
    ["XX000", "private failure", 503],
  ])("safely maps %s", async (code, message, status) => {
    mock.query.mockResolvedValueOnce({ data: current }).mockResolvedValueOnce({
      error: { code, message, details: "private detail" },
    });
    const response = await handleAttendanceRequest(request(), {
      businessId,
      appointmentId,
    });
    expect(response.status).toBe(status);
    expect(await response.text()).not.toContain("private");
  });
  it("rejects cross-origin cookie writes", async () => {
    const response = await handleAttendanceRequest(
      new Request("http://localhost/attendance", {
        method: "POST",
        headers: { Origin: "https://other.example.invalid" },
        body: "{}",
      }),
      { businessId, appointmentId },
    );
    expect(response.status).toBe(403);
    expect(mock.query).not.toHaveBeenCalled();
  });
  it("rejects attempts to set a penalty, actor or business rule", () => {
    for (const field of ["penalty", "banned", "actor_user_id", "business_id"])
      expect(
        attendanceInput.safeParse({ status: "absent", [field]: true }).success,
      ).toBe(false);
  });
  it.each(['W/"1:0"', '"0:0"', '"1:-1"', '"1:2147483648"', '"1"'])(
    "rejects malformed composite version %s",
    (value) => {
      expect(attendanceMatch.safeParse(value).success).toBe(false);
    },
  );
});
