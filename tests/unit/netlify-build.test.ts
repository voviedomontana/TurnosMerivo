import { afterEach, describe, expect, it, vi } from "vitest";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";

const site = randomUUID();
const origin = "https://codex-netlify-readiness--merivo-fixture.netlify.app";
const buildEnv = {
  NETLIFY: "true",
  VERCEL: "",
  CONTEXT: "branch-deploy",
  BRANCH: "codex/netlify-readiness",
  PULL_REQUEST: "false",
  REVIEW_ID: "",
  SITE_ID: site,
  PUBLIC_BOOKING_NETLIFY_SITE_ID: site,
  DEPLOY_PRIME_URL: origin,
  PUBLIC_BOOKING_ORIGIN: origin,
  PUBLIC_BOOKING_ENVIRONMENT: "staging",
  PUBLIC_BOOKING_NETWORK_MODE: "netlify-direct",
  BOOKING_RECOVERY_KEY: "",
  PUBLIC_BOOKING_RECOVERY_KEY: "",
};
function check(changes: Record<string, string | undefined> = {}) {
  return spawnSync(process.execPath, ["scripts/netlify-build-guard.mjs"], {
    env: { ...process.env, ...buildEnv, ...changes },
    encoding: "utf8",
    timeout: 10000,
  });
}
afterEach(() => vi.unstubAllEnvs());

describe("Netlify offline build guard", () => {
  it("allows only the explicitly pinned staging branch and returns no secrets", () => {
    const result = check({ BOOKING_ENCRYPTION_KEYS: "synthetic-private-key" });
    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout)).toMatchObject({
      status: "STAGING_BUILD_ALLOWED",
      contactedServices: false,
      readyForBookings: false,
    });
    expect(result.stdout + result.stderr).not.toContain(
      "synthetic-private-key",
    );
  });
  it.each([
    { CONTEXT: "production" },
    { CONTEXT: "deploy-preview" },
    { CONTEXT: "dev" },
    { BRANCH: "main" },
    { BRANCH: "codex/staging-readiness" },
    { PULL_REQUEST: "true" },
    { REVIEW_ID: "1" },
    { SITE_ID: randomUUID() },
    { NETLIFY: "false" },
    { VERCEL: "1" },
    { PUBLIC_BOOKING_ENVIRONMENT: "production" },
    { PUBLIC_BOOKING_ORIGIN: "https://merivo-fixture.netlify.app" },
    { URL: origin, DEPLOY_PRIME_URL: "https://foreign.netlify.app" },
    { BOOKING_RECOVERY_KEY: "synthetic-recovery" },
  ])("blocks an unapproved build %#", (changes) => {
    expect(check(changes).status).toBe(2);
  });
  it("embeds only public deployment identifiers and leaves non-Netlify artifacts unmarked", async () => {
    for (const [name, value] of Object.entries(buildEnv))
      vi.stubEnv(name, value);
    vi.stubEnv("BOOKING_ENCRYPTION_KEYS", "synthetic-private-key");
    vi.resetModules();
    const { default: config } = await import("../../next.config");
    expect(config.env).toEqual({
      MERIVO_NETLIFY_BUILD_SITE_ID: site,
      MERIVO_NETLIFY_BUILD_CONTEXT: "branch-deploy",
      MERIVO_NETLIFY_BUILD_BRANCH: "codex/netlify-readiness",
      MERIVO_NETLIFY_BUILD_ORIGIN: origin,
      MERIVO_NETLIFY_BUILD_DATABASE_REF: "",
    });
    vi.stubEnv("NETLIFY", "");
    vi.resetModules();
    const { default: standard } = await import("../../next.config");
    expect(
      Object.values(standard.env ?? {}).every((value) => value === ""),
    ).toBe(true);
  });
});
