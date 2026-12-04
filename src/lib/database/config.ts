import { X509Certificate } from "node:crypto";

export function parseAppServerDatabaseSsl(
  url: string,
  certificate?: string,
): false | { rejectUnauthorized: true; ca?: string } {
  if (["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname)) {
    return false;
  }
  if (!certificate) return { rejectUnauthorized: true };
  try {
    const pem = certificate.trim();
    if (
      Buffer.byteLength(certificate, "utf8") > 16_384 ||
      !/^-----BEGIN CERTIFICATE-----\r?\n[A-Za-z0-9+/=\r\n]+\r?\n-----END CERTIFICATE-----$/.test(
        pem,
      ) ||
      !new X509Certificate(pem).ca
    ) {
      throw new Error("Invalid certificate");
    }
    return { rejectUnauthorized: true, ca: pem };
  } catch {
    throw new Error(
      "Invalid DATABASE_SSL_CA. Use a single public CA certificate in PEM format with actual newlines (maximum 16 KiB).",
    );
  }
}

export function parseAppServerDatabaseUrl(
  value?: string,
  projectRef?: string,
): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    const username = decodeURIComponent(url.username);
    const pooled = Boolean(
      projectRef &&
      /^[a-z]{20}$/.test(projectRef) &&
      username === `app_server.${projectRef}` &&
      /^[a-z0-9-]+\.pooler\.supabase\.com$/.test(url.hostname) &&
      ["5432", "6543"].includes(url.port) &&
      url.pathname === "/postgres",
    );
    if (
      !["postgres:", "postgresql:"].includes(url.protocol) ||
      (username !== "app_server" && !pooled) ||
      !url.password ||
      !url.hostname ||
      url.pathname === "/" ||
      url.search ||
      url.hash
    ) {
      throw new Error("Invalid configuration");
    }
    return value;
  } catch {
    throw new Error(
      "Invalid DATABASE_URL_APP_SERVER. Use the restricted app_server connection described in the README.",
    );
  }
}
