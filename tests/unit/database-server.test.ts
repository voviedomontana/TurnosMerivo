import { rootCertificates } from "node:tls";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ postgres: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("postgres", () => ({ default: mocks.postgres }));

describe("private database client TLS wiring", () => {
  beforeEach(() => {
    vi.resetModules();
    mocks.postgres.mockReset().mockReturnValue({ synthetic: true });
    vi.stubEnv("DATABASE_URL_APP_SERVER", "");
    vi.stubEnv("DATABASE_SSL_CA", "");
    vi.stubEnv("SUPABASE_PROJECT_REF", "");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("does not create a client when the optional connection is absent", async () => {
    vi.stubEnv("DATABASE_SSL_CA", "invalid-unused-certificate");
    const { getAppServerDatabase } = await import("@/lib/database/server");
    expect(getAppServerDatabase()).toBeNull();
    expect(mocks.postgres).not.toHaveBeenCalled();
  });

  it("passes the CA to postgres while preserving pooler limits and strict TLS", async () => {
    const ref = "abcdefghijklmnopqrst";
    const url = `postgresql://app_server.${ref}:synthetic@aws-0-us-east-1.pooler.supabase.com:6543/postgres`;
    vi.stubEnv("DATABASE_URL_APP_SERVER", url);
    vi.stubEnv("SUPABASE_PROJECT_REF", ref);
    vi.stubEnv("DATABASE_SSL_CA", rootCertificates[0]);
    const { getAppServerDatabase } = await import("@/lib/database/server");
    expect(getAppServerDatabase()).toBe(getAppServerDatabase());
    expect(mocks.postgres).toHaveBeenCalledTimes(1);
    expect(mocks.postgres).toHaveBeenCalledWith(
      url,
      expect.objectContaining({
        max: 2,
        prepare: false,
        connect_timeout: 5,
        ssl: { rejectUnauthorized: true, ca: rootCertificates[0].trim() },
      }),
    );
  });

  it("fails before creating a remote client if CA configuration is invalid", async () => {
    vi.stubEnv(
      "DATABASE_URL_APP_SERVER",
      "postgresql://app_server:synthetic@db.example.invalid/postgres",
    );
    vi.stubEnv("DATABASE_SSL_CA", "invalid-certificate");
    const { getAppServerDatabase } = await import("@/lib/database/server");
    expect(() => getAppServerDatabase()).toThrow("Invalid DATABASE_SSL_CA.");
    expect(mocks.postgres).not.toHaveBeenCalled();
  });
});
