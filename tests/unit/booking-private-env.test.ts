import { describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { publicConfig } from "@/modules/public-booking/config";

const key = () => randomBytes(32).toString("base64url");
function config(): Record<string, string> {
  return {
    PUBLIC_BOOKING_ENVIRONMENT: "staging",
    PUBLIC_BOOKING_ORIGIN: "https://staging.example.test",
    PUBLIC_BOOKING_NETWORK_MODE: "vercel-direct",
    VERCEL: "1",
    VERCEL_ENV: "preview",
    VERCEL_PROJECT_ID: "prj_fixture",
    PUBLIC_BOOKING_VERCEL_PROJECT_ID: "prj_fixture",
    PUBLIC_BOOKING_TURNSTILE_SITE_KEY: "synthetic-public-site-key",
    BOOKING_TURNSTILE_SECRET: "synthetic-private-provider-key",
    BOOKING_NETWORK_KEY: key(),
    BOOKING_CHALLENGE_KEY: key(),
    BOOKING_ENCRYPTION_KEYS: JSON.stringify({
      active: "v1",
      keys: { v1: key() },
    }),
  };
}
describe("hosted private booking environment names", () => {
  it("accepts private names without legacy aliases", () => {
    const env = config();
    expect(publicConfig(env).human?.secret).toBe(env.BOOKING_TURNSTILE_SECRET);
    expect(publicConfig(env).challenge.toString("base64url")).toBe(
      env.BOOKING_CHALLENGE_KEY,
    );
  });
  it("preserves legacy configuration and blank-template compatibility", () => {
    const env = config();
    for (const name of Object.keys(env).filter((name) =>
      name.startsWith("BOOKING_"),
    )) {
      env["PUBLIC_" + name] = env[name];
      env[name] = "";
    }
    expect(publicConfig(env).mode).toBe("staging");
  });
  it("never falls back from a malformed nonempty private key", () => {
    for (const name of [
      "BOOKING_NETWORK_KEY",
      "BOOKING_CHALLENGE_KEY",
      "BOOKING_ENCRYPTION_KEYS",
    ]) {
      const env = config();
      env["PUBLIC_" + name] = env[name];
      env[name] = "invalid";
      expect(() => publicConfig(env)).toThrow();
    }
  });
  it("preserves key separation and the production denial", () => {
    const env = config();
    expect(() =>
      publicConfig({ ...env, BOOKING_NETWORK_KEY: env.BOOKING_CHALLENGE_KEY }),
    ).toThrow();
    expect(() => publicConfig({ ...env, VERCEL_ENV: "production" })).toThrow();
  });
});
