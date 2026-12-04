import { describe, expect, it } from "vitest";
import { rootCertificates } from "node:tls";
import {
  parseAppServerDatabaseSsl,
  parseAppServerDatabaseUrl,
} from "@/lib/database/config";

describe("database TLS configuration", () => {
  const remote =
    "postgresql://app_server:synthetic@db.example.invalid/postgres";
  const ca = rootCertificates[0];

  it("keeps remote chain and hostname verification enabled without a custom CA", () => {
    expect(parseAppServerDatabaseSsl(remote)).toEqual({
      rejectUnauthorized: true,
    });
  });
  it("accepts a public X.509 CA with actual LF or CRLF newlines", () => {
    for (const pem of [ca, ca.replace(/\n/g, "\r\n")]) {
      expect(parseAppServerDatabaseSsl(remote, `  ${pem}\n`)).toEqual({
        rejectUnauthorized: true,
        ca: pem.trim(),
      });
    }
  });
  it.each([
    "not-a-certificate",
    ca.replace(/\n/g, "\\n"),
    `${ca}\n${ca}`,
    `${ca}\n-----BEGIN PRIVATE KEY-----\nsynthetic\n-----END PRIVATE KEY-----`,
    "-----BEGIN CERTIFICATE-----\naW52YWxpZA==\n-----END CERTIFICATE-----",
    " ".repeat(16_385),
  ])(
    "rejects malformed, oversized or mixed material without echoing it %#",
    (pem) => {
      expect(() => parseAppServerDatabaseSsl(remote, pem)).toThrow(
        /^Invalid DATABASE_SSL_CA\. Use a single public CA certificate in PEM format with actual newlines \(maximum 16 KiB\)\.$/,
      );
    },
  );
  it.each(["localhost", "127.0.0.1", "[::1]"])(
    "preserves the existing loopback development connection for %s",
    (hostname) => {
      expect(
        parseAppServerDatabaseSsl(
          `postgresql://app_server:synthetic@${hostname}:54322/postgres`,
          ca,
        ),
      ).toBe(false);
    },
  );
});

describe("restricted server connection", () => {
  const ref = "abcdefghijklmnopqrst";
  const pooler = `postgresql://app_server.${ref}:synthetic@aws-0-us-east-1.pooler.supabase.com:6543/postgres`;
  it("accepts the pinned restricted role through the hosted shared pooler", () => {
    expect(parseAppServerDatabaseUrl(pooler, ref)).toBe(pooler);
    expect(
      parseAppServerDatabaseUrl(pooler.replace(":6543/", ":5432/"), ref),
    ).toContain(":5432/");
  });
  it.each([
    [pooler, undefined],
    [pooler, "tsrqponmlkjihgfedcba"],
    [pooler.replace("app_server.", "postgres."), ref],
    [pooler.replace("app_server.", "service_role."), ref],
    [
      pooler.replace(
        "pooler.supabase.com",
        "pooler.supabase.com.attacker.test",
      ),
      ref,
    ],
    [pooler.replace("aws-0-us-east-1.pooler.supabase.com", "127.0.0.1"), ref],
    [pooler.replace(":6543/", ":1234/"), ref],
    [pooler.replace("/postgres", "/other"), ref],
    [pooler + "?options=role%3Dpostgres", ref],
  ])(
    "rejects an unpinned, privileged or malformed pooled connection %#",
    (url, project) => {
      expect(() => parseAppServerDatabaseUrl(url, project)).toThrow(
        "Invalid DATABASE_URL_APP_SERVER.",
      );
    },
  );
  it("is optional for the landing", () => {
    expect(parseAppServerDatabaseUrl()).toBeNull();
    expect(parseAppServerDatabaseUrl("")).toBeNull();
  });
  it("accepts only the restricted login", () => {
    const url = "postgresql://app_server:example@127.0.0.1:54322/postgres";
    expect(parseAppServerDatabaseUrl(url)).toBe(url);
  });
  it.each([
    "postgresql://postgres:example@127.0.0.1:54322/postgres",
    "postgresql://service_role:example@127.0.0.1:54322/postgres",
    "postgresql://app_server@127.0.0.1:54322/postgres",
    "postgresql://app_server:example@127.0.0.1:54322/postgres?options=override",
    "invalid",
  ])(
    "rejects invalid or privileged connections without echoing credentials",
    (url) => {
      expect(() => parseAppServerDatabaseUrl(url)).toThrow(
        "Invalid DATABASE_URL_APP_SERVER.",
      );
    },
  );
});
