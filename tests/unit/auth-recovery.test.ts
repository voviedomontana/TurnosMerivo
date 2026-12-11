import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  reset: vi.fn(),
  verify: vi.fn(),
  getUser: vi.fn(),
  factors: vi.fn(),
  assurance: vi.fn(),
  update: vi.fn(),
  challenge: vi.fn(),
  available: true,
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: async () =>
    mocks.available
      ? {
          auth: {
            resetPasswordForEmail: mocks.reset,
            verifyOtp: mocks.verify,
            getUser: mocks.getUser,
            updateUser: mocks.update,
            mfa: {
              listFactors: mocks.factors,
              getAuthenticatorAssuranceLevel: mocks.assurance,
              challengeAndVerify: mocks.challenge,
            },
          },
        }
      : null,
}));
import {
  requestRecoveryAction,
  verifyRecoveryAction,
} from "@/modules/auth/recovery-actions";
import { passwordAction, verifyAction } from "@/modules/auth/actions";

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}
beforeEach(() => {
  vi.resetAllMocks();
  mocks.available = true;
  mocks.getUser.mockResolvedValue({
    data: { user: { email_confirmed_at: "2026-12-01" } },
    error: null,
  });
  mocks.factors.mockResolvedValue({ data: { all: [] }, error: null });
  mocks.assurance.mockResolvedValue({
    data: { currentLevel: "aal1" },
    error: null,
  });
  mocks.update.mockResolvedValue({ error: null });
});
describe("password recovery without account enumeration", () => {
  it("returns the same safe feedback for known, unknown, rate-limited and failed delivery", async () => {
    const results = [];
    for (const result of [
      { error: null },
      { error: { code: "user_not_found" } },
      { error: { code: "over_email_send_rate_limit" } },
      { error: { message: "private SMTP detail" } },
    ]) {
      mocks.reset.mockResolvedValueOnce(result);
      results.push(
        await requestRecoveryAction(
          {},
          form({
            email: "fixture@example.test",
            redirectTo: "https://attacker.test",
          }),
        ),
      );
    }
    expect(new Set(results.map((r) => r.message)).size).toBe(1);
    expect(mocks.reset).toHaveBeenCalledWith("fixture@example.test");
    expect(JSON.stringify(results)).not.toMatch(
      /SMTP|user_not_found|fixture@example/,
    );
  });
  it("does not expose transport failures or send malformed addresses", async () => {
    mocks.reset.mockRejectedValueOnce(new Error("private transport"));
    expect(
      (await requestRecoveryAction({}, form({ email: "fixture@example.test" })))
        .message,
    ).not.toContain("private");
    mocks.reset.mockClear();
    await requestRecoveryAction({}, form({ email: "invalid" }));
    expect(mocks.reset).not.toHaveBeenCalled();
  });
  it("accepts only an email and six-digit recovery OTP, never a supplied type or redirect", async () => {
    mocks.verify.mockResolvedValue({ error: null });
    await expect(
      verifyRecoveryAction(
        {},
        form({
          email: "fixture@example.test",
          code: "123456",
          type: "invite",
          next: "https://attacker.test",
        }),
      ),
    ).rejects.toThrow("redirect:/seguridad?recovery=1");
    expect(mocks.verify).toHaveBeenCalledExactlyOnceWith({
      email: "fixture@example.test",
      token: "123456",
      type: "recovery",
    });
  });
  it.each(["", "12345", "1234567", "abcdef"])(
    "rejects invalid OTP syntax %s before Auth",
    async (code) => {
      await verifyRecoveryAction(
        {},
        form({ email: "fixture@example.test", code }),
      );
      expect(mocks.verify).not.toHaveBeenCalled();
    },
  );
  it("does not redirect on expired, reused or invalid OTP and hides provider detail", async () => {
    mocks.verify.mockResolvedValue({
      error: { message: "private provider detail" },
    });
    const result = await verifyRecoveryAction(
      {},
      form({ email: "fixture@example.test", code: "123456" }),
    );
    expect(result.message).toContain("venció");
    expect(result.message).not.toContain("private");
  });
});
describe("password changes retain verified MFA", () => {
  it.each([
    ["password", "/seguridad?recovery=1"],
    ["https://attacker.test", "/app"],
  ])(
    "keeps MFA return destinations fixed for %s",
    async (continueTo, destination) => {
      mocks.challenge.mockResolvedValue({ error: null });
      await expect(
        verifyAction(
          {},
          form({
            factorId: "14000000-0000-4000-8000-000000000001",
            code: "123456",
            continueTo,
          }),
        ),
      ).rejects.toThrow(`redirect:${destination}`);
    },
  );
  it("rejects an unverified session before consulting factors or updating a password", async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: null },
      error: { code: "invalid_token" },
    });
    await passwordAction({}, form({ password: "synthetic-password-new" }));
    expect(mocks.factors).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("denies direct AAL1 password writes when any verified factor exists", async () => {
    mocks.factors.mockResolvedValue({
      data: { all: [{ status: "verified" }] },
      error: null,
    });
    expect(
      (await passwordAction({}, form({ password: "synthetic-password-new" })))
        .message,
    ).toContain("autenticador");
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it.each(["factors", "assurance"])(
    "fails closed when %s lookup fails",
    async (kind) => {
      mocks.factors.mockResolvedValue({
        data: { all: [{ status: "verified" }] },
        error: null,
      });
      mocks[kind as "factors" | "assurance"].mockResolvedValue({
        data: null,
        error: { message: "private failure" },
      });
      await passwordAction({}, form({ password: "synthetic-password-new" }));
      expect(mocks.update).not.toHaveBeenCalled();
    },
  );
  it("allows verified AAL2 and never unenrolls a factor", async () => {
    mocks.factors.mockResolvedValue({
      data: { all: [{ status: "verified" }] },
      error: null,
    });
    mocks.assurance.mockResolvedValue({
      data: { currentLevel: "aal2" },
      error: null,
    });
    expect(
      (await passwordAction({}, form({ password: "synthetic-password-new" })))
        .message,
    ).toBe("Contraseña actualizada.");
    expect(mocks.update).toHaveBeenCalledExactlyOnceWith({
      password: "synthetic-password-new",
    });
  });
});
