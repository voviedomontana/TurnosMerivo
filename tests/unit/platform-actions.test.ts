import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  admin: {
    createUser: vi.fn(),
    updateUserById: vi.fn(),
    mfa: { listFactors: vi.fn(), deleteFactor: vi.fn() },
  },
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/modules/auth/auth-admin", () => ({
  authAdminClient: () => mocks.admin,
}));
vi.mock("@/modules/auth/service", () => {
  class AccessError extends Error {
    constructor(
      public code: string,
      public status: number,
    ) {
      super(code);
    }
  }
  return { AccessError, accessMessage: () => "denied", rpc: mocks.rpc };
});
import { AccessError } from "@/modules/auth/service";
import {
  createUserAction,
  resetMfaAction,
  setActiveAction,
  setPasswordAction,
} from "@/modules/platform/actions";

const owner = "10000000-0000-4000-8000-000000000001";
const barber = "10000000-0000-4000-8000-000000000002";
const user = (id: string, platform_admin: boolean) => ({
  id,
  email: "x@example.test",
  full_name: "X",
  active: true,
  platform_admin,
  has_mfa: true,
  access: [],
});
const input = {
  email: "new@example.test",
  fullName: "New",
  password: "una-clave-larga",
  businessId: null,
  role: null,
};
const adminCalls = () => [
  mocks.admin.createUser,
  mocks.admin.updateUserById,
  mocks.admin.mfa.listFactors,
  mocks.admin.mfa.deleteFactor,
];
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("SUPABASE_AUTH_ADMIN_KEY", "synthetic");
  mocks.rpc.mockResolvedValue({
    businesses: [],
    users: [user(owner, true), user(barber, false)],
  });
});
describe("owner console actions", () => {
  it("never touches the privileged key when the database says no", async () => {
    mocks.rpc.mockRejectedValue(new AccessError("FORBIDDEN", 403));
    for (const result of [
      await createUserAction(input),
      await setPasswordAction(barber, "otra-clave-larga"),
      await setActiveAction(barber, false),
      await resetMfaAction(barber),
    ])
      expect(result.ok).toBe(false);
    for (const call of adminCalls()) expect(call).not.toHaveBeenCalled();
  });
  it("protects the owner's own account and unknown users", async () => {
    expect((await setPasswordAction(owner, "otra-clave-larga")).ok).toBe(false);
    expect((await resetMfaAction(owner)).ok).toBe(false);
    expect((await setActiveAction(owner, false)).ok).toBe(false);
    expect(
      (await resetMfaAction("10000000-0000-4000-8000-000000000009")).ok,
    ).toBe(false);
    for (const call of adminCalls()) expect(call).not.toHaveBeenCalled();
  });
  it("creates a confirmed account without sending email", async () => {
    mocks.admin.createUser.mockResolvedValue({
      data: { user: { id: barber } },
      error: null,
    });
    expect((await createUserAction(input)).ok).toBe(true);
    expect(mocks.admin.createUser).toHaveBeenCalledWith({
      email: input.email,
      password: input.password,
      email_confirm: true,
    });
  });
  it("makes an old unconfirmed invitation usable with a new password", async () => {
    mocks.admin.updateUserById.mockResolvedValue({ error: null });
    expect((await setPasswordAction(barber, "otra-clave-larga")).ok).toBe(true);
    expect(mocks.admin.updateUserById).toHaveBeenCalledWith(barber, {
      password: "otra-clave-larga",
      email_confirm: true,
    });
  });
  it("explains a missing server key", async () => {
    vi.stubEnv("SUPABASE_AUTH_ADMIN_KEY", "");
    expect((await createUserAction(input)).message).toContain(
      "SUPABASE_AUTH_ADMIN_KEY",
    );
  });
});
