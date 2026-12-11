import { afterEach, describe, expect, it, vi } from "vitest";
import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import { publicConfig, runtimeGate } from "@/modules/public-booking/config";
import { readIfMatch } from "@/lib/http/if-match";

const site = "79000000-0000-4000-8000-000000000002";
const ref = "bbbbbbbbbbbbbbbbbbbb";
const origin = "https://merivo-production-fixture.netlify.app";
function setup(): Record<string, string> {
  const key = () => randomBytes(32).toString("base64url");
  const env = {
    NETLIFY: "true",
    VERCEL: "",
    CONTEXT: "production",
    BRANCH: "codex/production-readiness",
    PULL_REQUEST: "false",
    REVIEW_ID: "",
    SITE_ID: site,
    PUBLIC_BOOKING_NETLIFY_SITE_ID: site,
    PUBLIC_BOOKING_ENVIRONMENT: "production",
    PUBLIC_BOOKING_PRIVACY_NOTICE_VERSION: "synthetic-notice-v1",
    PUBLIC_BOOKING_PRIVACY_NOTICE_TEXT:
      "Synthetic approved notice used only by this isolated test configuration; never a real privacy notice.",
    PUBLIC_BOOKING_NETWORK_MODE: "netlify-direct",
    PUBLIC_BOOKING_ORIGIN: origin,
    URL: origin,
    DEPLOY_PRIME_URL: origin,
    SUPABASE_PROJECT_REF: ref,
    NEXT_PUBLIC_SUPABASE_URL: `https://${ref}.supabase.co`,
    BOOKING_CHALLENGE_KEY: key(),
    BOOKING_NETWORK_KEY: key(),
    BOOKING_ENCRYPTION_KEYS: JSON.stringify({
      active: "p1",
      keys: { p1: key() },
    }),
    PUBLIC_BOOKING_TURNSTILE_SITE_KEY: "synthetic-turnstile-public",
    BOOKING_TURNSTILE_SECRET: "synthetic-turnstile-private",
  };
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  for (const [name, value] of Object.entries({
    MERIVO_NETLIFY_BUILD_SITE_ID: site,
    MERIVO_NETLIFY_BUILD_CONTEXT: "production",
    MERIVO_NETLIFY_BUILD_BRANCH: "codex/production-readiness",
    MERIVO_NETLIFY_BUILD_ORIGIN: origin,
    MERIVO_NETLIFY_BUILD_DATABASE_REF: ref,
  }))
    vi.stubEnv(name, value);
  return env;
}
afterEach(() => vi.unstubAllEnvs());
describe("production public booking isolation", () => {
  it("pins the production site, database and origin and selects its separate SQL gate", () => {
    const config = publicConfig(setup());
    expect(config.mode).toBe("production");
    expect(runtimeGate(config)).toEqual({
      statement:
        "select app_internal.public_production_ready($1,$2::uuid,$3) as value",
      values: [origin, site, ref],
    });
    expect(config.productionBinding).toEqual({
      origin,
      siteId: site,
      projectRef: ref,
    });
  });
  it.each([
    { SITE_ID: "79000000-0000-4000-8000-000000000003" },
    { PUBLIC_BOOKING_NETWORK_MODE: "vercel-direct" },
    { VERCEL: "1" },
    {
      PUBLIC_BOOKING_ORIGIN:
        "https://preview--merivo-production-fixture.netlify.app",
    },
    { SUPABASE_PROJECT_REF: "kuqtskhtsvpluhalxiav" },
    { SUPABASE_PROJECT_REF: "aadrzawmzrstpyuluxqk" },
    { NEXT_PUBLIC_SUPABASE_URL: "https://kuqtskhtsvpluhalxiav.supabase.co" },
    { BOOKING_TURNSTILE_SECRET: "" },
    { BOOKING_CHALLENGE_KEY: "" },
    { BOOKING_NETWORK_KEY: "" },
    { BOOKING_ENCRYPTION_KEYS: "" },
    { PUBLIC_BOOKING_PRIVACY_NOTICE_VERSION: "" },
    { PUBLIC_BOOKING_PRIVACY_NOTICE_TEXT: "" },
  ])("rejects foreign or incomplete production settings %#", (change) => {
    expect(() => publicConfig({ ...setup(), ...change })).toThrow();
  });
  it.each([
    ["MERIVO_NETLIFY_BUILD_SITE_ID", ""],
    ["MERIVO_NETLIFY_BUILD_CONTEXT", "branch-deploy"],
    ["MERIVO_NETLIFY_BUILD_BRANCH", "main"],
    ["MERIVO_NETLIFY_BUILD_DATABASE_REF", "cccccccccccccccccccc"],
    ["MERIVO_NETLIFY_BUILD_ORIGIN", "https://foreign.netlify.app"],
  ])("rejects an invalid compiled production binding %s", (name, value) => {
    const env = setup();
    vi.stubEnv(name, value);
    expect(() => publicConfig(env)).toThrow();
    expect(readIfMatch(new Headers({ "x-merivo-if-match": '"2"' }))).toBeNull();
  });
  it("accepts only the caller's exact duplicate precondition and never supplies a default", () => {
    setup();
    expect(readIfMatch(new Headers())).toBeNull();
    expect(readIfMatch(new Headers({ "x-merivo-if-match": '"2"' }))).toBe(
      '"2"',
    );
    expect(() =>
      readIfMatch(
        new Headers({ "if-match": '"1"', "x-merivo-if-match": '"2"' }),
      ),
    ).toThrow(SyntaxError);
  });
  it("allows a production build without implying that bookings are enabled", () => {
    const result = spawnSync(
      process.execPath,
      ["scripts/netlify-build-guard.mjs"],
      { env: { ...process.env, ...setup() }, encoding: "utf8", timeout: 10000 },
    );
    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout)).toMatchObject({
      status: "PRODUCTION_BUILD_ALLOWED",
      readyForBookings: false,
    });
  });
  it("uses the canonical production URL when Netlify reports a release branch alias", async () => {
    const env = {
      ...setup(),
      DEPLOY_PRIME_URL:
        "https://codex-production-readiness--merivo-production-fixture.netlify.app",
    };
    vi.stubEnv("DEPLOY_PRIME_URL", env.DEPLOY_PRIME_URL);
    const result = spawnSync(
      process.execPath,
      ["scripts/netlify-build-guard.mjs"],
      { env: { ...process.env, ...env }, encoding: "utf8", timeout: 10000 },
    );
    expect(result.status).toBe(0);
    vi.resetModules();
    const { default: config } = await import("../../next.config");
    expect(config.env?.MERIVO_NETLIFY_BUILD_ORIGIN).toBe(origin);
  });
  it.each([
    "",
    "http://merivo-production-fixture.netlify.app",
    "https://foreign.netlify.app",
    "https://codex-production-readiness--merivo-production-fixture.netlify.app",
    origin + "/path",
    origin + "?token=synthetic-private-value",
    "https://synthetic-private-value@merivo-production-fixture.netlify.app",
  ])(
    "rejects an absent, unsafe or foreign canonical production URL %#",
    (url) => {
      const env = { ...setup(), URL: url };
      const result = spawnSync(
        process.execPath,
        ["scripts/netlify-build-guard.mjs"],
        { env: { ...process.env, ...env }, encoding: "utf8", timeout: 10000 },
      );
      expect(result.status).toBe(2);
      expect(result.stdout + result.stderr).not.toContain(
        "synthetic-private-value",
      );
    },
  );
  it.each([
    { CONTEXT: "deploy-preview" },
    { BRANCH: "main" },
    { PULL_REQUEST: "true" },
    { SUPABASE_PROJECT_REF: "kuqtskhtsvpluhalxiav" },
  ])("blocks untrusted production builds %#", (change) => {
    const result = spawnSync(
      process.execPath,
      ["scripts/netlify-build-guard.mjs"],
      {
        env: { ...process.env, ...setup(), ...change },
        encoding: "utf8",
        timeout: 10000,
      },
    );
    expect(result.status).toBe(2);
  });
});
