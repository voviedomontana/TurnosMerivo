import { afterEach, describe, expect, it, vi } from "vitest";
import { randomBytes, randomUUID } from "node:crypto";
import { publicConfig, runtimeGate } from "@/modules/public-booking/config";
import { networkIdentity } from "@/modules/public-booking/antiabuse";

const site = randomUUID();
const origin = "https://codex-netlify-readiness--merivo-fixture.netlify.app";

function setup() {
  const stamp = {
    MERIVO_NETLIFY_BUILD_SITE_ID: site,
    MERIVO_NETLIFY_BUILD_CONTEXT: "branch-deploy",
    MERIVO_NETLIFY_BUILD_BRANCH: "codex/netlify-readiness",
    MERIVO_NETLIFY_BUILD_ORIGIN: origin,
  };
  for (const [name, value] of Object.entries(stamp)) vi.stubEnv(name, value);
  return {
    PUBLIC_BOOKING_ENVIRONMENT: "staging",
    PUBLIC_BOOKING_ORIGIN: origin,
    PUBLIC_BOOKING_NETWORK_MODE: "netlify-direct",
    PUBLIC_BOOKING_NETLIFY_SITE_ID: site,
    SITE_ID: site,
    PUBLIC_BOOKING_NETWORK_KEY: randomBytes(32).toString("base64url"),
    PUBLIC_BOOKING_CHALLENGE_KEY: randomBytes(32).toString("base64url"),
    PUBLIC_BOOKING_TURNSTILE_SITE_KEY: "synthetic-turnstile-site",
    PUBLIC_BOOKING_TURNSTILE_SECRET: "synthetic-turnstile-secret",
    PUBLIC_BOOKING_ENCRYPTION_KEYS: JSON.stringify({
      active: "v1",
      keys: { v1: randomBytes(32).toString("base64url") },
    }),
  };
}

afterEach(() => vi.unstubAllEnvs());

describe("Netlify staging boundaries", () => {
  it("uses a pinned build stamp and runtime site without relying on build-only runtime variables", () => {
    const config = publicConfig(setup());
    expect(config.networkProvider).toBe("netlify");
    expect(runtimeGate(config)).toEqual({
      statement: "select app_internal.public_staging_ready($1) as value",
      values: [origin],
    });
  });

  it.each([
    { SITE_ID: randomUUID() },
    { SITE_ID: "" },
    { PUBLIC_BOOKING_NETLIFY_SITE_ID: randomUUID() },
    { PUBLIC_BOOKING_NETLIFY_SITE_ID: "" },
    { PUBLIC_BOOKING_ENVIRONMENT: "production" },
    { PUBLIC_BOOKING_ORIGIN: "https://merivo-fixture.netlify.app" },
    {
      PUBLIC_BOOKING_ORIGIN:
        "http://codex-netlify-readiness--merivo-fixture.netlify.app",
    },
    { PUBLIC_BOOKING_NETWORK_MODE: "x-forwarded-for" },
  ])("denies foreign, missing or production configuration %#", (change) => {
    expect(() => publicConfig({ ...setup(), ...change })).toThrow();
  });

  it.each([
    ["MERIVO_NETLIFY_BUILD_SITE_ID", randomUUID()],
    ["MERIVO_NETLIFY_BUILD_CONTEXT", "production"],
    ["MERIVO_NETLIFY_BUILD_CONTEXT", "deploy-preview"],
    ["MERIVO_NETLIFY_BUILD_CONTEXT", "dev"],
    ["MERIVO_NETLIFY_BUILD_BRANCH", "main"],
    ["MERIVO_NETLIFY_BUILD_BRANCH", "codex/staging-readiness"],
    ["MERIVO_NETLIFY_BUILD_ORIGIN", "https://merivo-fixture.netlify.app"],
    ["MERIVO_NETLIFY_BUILD_SITE_ID", ""],
  ])("denies an invalid build stamp %s", (name, value) => {
    const env = setup();
    vi.stubEnv(name, value);
    expect(() => publicConfig(env)).toThrow();
  });

  it("cannot substitute runtime copies of build metadata for the compiled stamp", () => {
    const env = setup();
    vi.stubEnv("MERIVO_NETLIFY_BUILD_CONTEXT", "");
    expect(() =>
      publicConfig({ ...env, CONTEXT: "branch-deploy", NETLIFY: "true" }),
    ).toThrow();
  });

  it("uses only Netlify's direct ingress header and separates provider and tenant quota identities", () => {
    const key = randomBytes(32);
    const headers = new Headers({
      "x-nf-client-connection-ip": "192.0.2.8",
      "x-vercel-forwarded-for": "198.51.100.8",
      "x-forwarded-for": "203.0.113.8",
    });
    const identity = networkIdentity(headers, key, "business", "netlify");
    expect(identity).toMatch(/^netlify:[a-f0-9]{64}$/);
    expect(identity).not.toContain("192.0.2.8");
    headers.set("x-forwarded-for", "203.0.113.9");
    headers.set("x-vercel-forwarded-for", "198.51.100.9");
    expect(networkIdentity(headers, key, "business", "netlify")).toBe(identity);
    expect(networkIdentity(headers, key, "other", "netlify")).not.toBe(
      identity,
    );
    headers.set("x-nf-client-connection-ip", "::ffff:192.0.2.8");
    expect(networkIdentity(headers, key, "business", "netlify")).toBe(identity);
    expect(
      networkIdentity(
        new Headers({ "x-vercel-forwarded-for": "192.0.2.8" }),
        key,
        "business",
      ),
    ).not.toBe(identity);
  });

  it.each([
    "",
    "unknown",
    "192.0.2.8, 192.0.2.9",
    "192.0.2.8:80",
    "[::1]",
    "fe80::1%eth0",
  ])(
    "never falls back to forwarded headers for invalid platform IP %s",
    (value) => {
      expect(() =>
        networkIdentity(
          new Headers({
            "x-nf-client-connection-ip": value,
            "x-vercel-forwarded-for": "192.0.2.8",
            "x-forwarded-for": "192.0.2.8",
          }),
          randomBytes(32),
          "business",
          "netlify",
        ),
      ).toThrow("NETWORK_UNAVAILABLE");
    },
  );
});
