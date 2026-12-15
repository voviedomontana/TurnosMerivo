import assert from "node:assert/strict";
import http from "node:http";
import net from "node:net";
import { spawn } from "node:child_process";
import {
  cpSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
  unlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { createServerClient } from "@supabase/ssr";
import { chromium } from "@playwright/test";
import { runServicePromotionBrowser } from "./service-promotion-browser.mjs";
import { runCustomerBrowser } from "./customer-browser.mjs";
import { runStaffNoticesBrowser } from "./staff-notices-browser.mjs";
import { runBusinessReportsBrowser } from "./business-reports-browser.mjs";
import { runCustomerHistoryBrowser } from "./customer-history-browser.mjs";
import { runPrivateReviewBrowser } from "./private-review-browser.mjs";
import { runPublicCatalogBrowser } from "./public-catalog-browser.mjs";
import { runPublicBookingBrowser } from "./public-booking-browser.mjs";
import { runPublicBookingHttp } from "./public-booking-http.mjs";

export async function runAm0405Browser({
  publicDatabaseUrl,
  publicFocus,
  sql,
  auth,
  rest,
  users,
}) {
  const root = process.cwd(),
    project = mkdtempSync(path.join(tmpdir(), "merivo-ui-"));
  const traces = [];
  let checkpoint = "temporary build";
  let server, browser;
  const publicKey = `sb_publishable_${randomBytes(24).toString("base64url")}`;
  const gateway = http.createServer((request, response) => {
    const route = request.url.startsWith("/auth/v1/")
      ? [auth, "/auth/v1"]
      : request.url.startsWith("/rest/v1/")
        ? [rest, "/rest/v1"]
        : null;
    if (!route) {
      response.writeHead(404);
      response.end();
      return;
    }
    const target = new URL(route[0] + request.url.slice(route[1].length));
    // Only metadata is observed. Bodies, credentials, cookies and tokens are not logged.
    if (request.headers["x-request-id"])
      traces.push({
        path: target.pathname,
        id: request.headers["x-request-id"],
      });
    const upstream = http.request(
      target,
      {
        method: request.method,
        headers: { ...request.headers, host: target.host },
      },
      (incoming) => {
        response.writeHead(incoming.statusCode, incoming.headers);
        incoming.pipe(response);
      },
    );
    upstream.on("error", () => {
      response.writeHead(503);
      response.end();
    });
    request.pipe(upstream);
  });
  const execute = (args, env) =>
    new Promise((resolve, reject) => {
      const child = spawn(process.execPath, args, {
        cwd: project,
        env,
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"],
      });
      let diagnostic = "";
      child.stdout.on("data", (chunk) => {
        diagnostic += chunk;
      });
      child.stderr.on("data", (chunk) => {
        diagnostic += chunk;
      });
      child.on("error", () =>
        reject(new Error("Isolated Next build could not start")),
      );
      child.on("close", (code) => {
        if (code !== 0)
          reject(
            new Error(
              `Isolated Next build failed (${code}); ${diagnostic.includes("Type error") ? "TypeScript diagnostics present" : "no output exposed"}`,
            ),
          );
        else resolve();
      });
    });
  try {
    await new Promise((resolve) => gateway.listen(0, "127.0.0.1", resolve));
    const gatewayUrl = `http://127.0.0.1:${gateway.address().port}`;
    const systemKeys = [
      "PATH",
      "Path",
      "SystemRoot",
      "WINDIR",
      "ComSpec",
      "TEMP",
      "TMP",
      "USERPROFILE",
      "APPDATA",
      "LOCALAPPDATA",
      "PATHEXT",
      "NUMBER_OF_PROCESSORS",
    ];
    const env = Object.fromEntries(
      systemKeys
        .filter((key) => process.env[key])
        .map((key) => [key, process.env[key]]),
    );
    Object.assign(env, {
      NODE_ENV: "production",
      NEXT_TELEMETRY_DISABLED: "1",
      NEXT_PUBLIC_SUPABASE_URL: gatewayUrl,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publicKey,
      SUPABASE_AUTH_ADMIN_KEY: "isolated-unused-key",
      DATABASE_URL_APP_SERVER: publicDatabaseUrl,
      PUBLIC_BOOKING_ENVIRONMENT: "discardable",
      PUBLIC_BOOKING_NETWORK_MODE: "loopback-only",
      PUBLIC_BOOKING_TEST_ORIGIN: "http://127.0.0.1:1",
      PUBLIC_BOOKING_TEST_CHALLENGE_KEY: randomBytes(32).toString("base64url"),
      PUBLIC_BOOKING_ENCRYPTION_KEYS: JSON.stringify({
        active: "v1",
        keys: { v1: randomBytes(32).toString("base64url") },
      }),
    });
    // Copy application sources only: no .env, backups, Git metadata or credentials.
    for (const file of [
      "src",
      "public",
      "package.json",
      "package-lock.json",
      "tsconfig.json",
      "next.config.ts",
      "postcss.config.mjs",
      "components.json",
    ])
      cpSync(path.join(root, file), path.join(project, file), {
        recursive: true,
      });
    symlinkSync(
      path.join(root, "node_modules"),
      path.join(project, "node_modules"),
      "junction",
    );
    const next = path.join(root, "node_modules/next/dist/bin/next");
    console.log(
      "Building isolated Next copy with synthetic Auth/API configuration (no owner .env).",
    );
    await execute([next, "build", project, "--webpack"], env);
    const reservation = net.createServer();
    await new Promise((resolve) => reservation.listen(0, "127.0.0.1", resolve));
    const port = reservation.address().port;
    await new Promise((resolve) => reservation.close(resolve));
    const origin = `http://127.0.0.1:${port}`;
    env.PUBLIC_BOOKING_TEST_ORIGIN = origin;
    server = spawn(
      process.execPath,
      [
        next,
        "start",
        project,
        "--hostname",
        "127.0.0.1",
        "--port",
        String(port),
      ],
      {
        cwd: project,
        env,
        windowsHide: true,
        stdio: ["ignore", "ignore", "ignore"],
      },
    );
    let ready = false;
    for (let n = 0; n < 100; n++) {
      try {
        if ((await fetch(origin, { signal: AbortSignal.timeout(1000) })).ok) {
          ready = true;
          break;
        }
      } catch {
        /* New test process only. */
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    assert.ok(ready, "Isolated Next server did not become ready");
    const jar = [];
    const client = createServerClient(gatewayUrl, publicKey, {
      cookieOptions: {
        httpOnly: true,
        secure: false,
        sameSite: "lax",
        path: "/",
      },
      cookies: {
        getAll: () => jar,
        setAll: (values) => {
          for (const cookie of values) {
            const index = jar.findIndex((x) => x.name === cookie.name);
            if (index >= 0) jar.splice(index, 1);
            jar.push(cookie);
          }
        },
      },
    });
    const session = await client.auth.setSession(users[0].session);
    assert.equal(session.error, null, "Synthetic aal2 session must be valid");
    assert.ok(jar.length > 0);
    browser = await chromium.launch({ headless: true });
    if (!publicFocus) {
      checkpoint = "customer browser and HTTP";
      await runCustomerBrowser({
        browser,
        origin,
        jar,
        users,
        sql,
        gatewayUrl,
        publicKey,
      });
      checkpoint = "staff notices browser and HTTP";
      await runStaffNoticesBrowser({ browser, origin, jar, users, sql });
      checkpoint = "business reports browser and HTTP";
      await runBusinessReportsBrowser({ browser, origin, jar, users, sql });
      checkpoint = "customer history browser and HTTP";
      await runCustomerHistoryBrowser({ browser, origin, jar, users, sql });
    }
    checkpoint = "service promotion browser and HTTP";
    await runServicePromotionBrowser({ browser, origin, sql, users, jar });
    checkpoint = "public catalog browser and HTTP";
    await runPublicCatalogBrowser({ browser, origin, sql });
    sql("update app.public_booking_runtime set disposable=true;");
    checkpoint = "public booking HTTP security";
    await runPublicBookingHttp({
      browser,
      origin,
      sql,
      users,
      keyring: env.PUBLIC_BOOKING_ENCRYPTION_KEYS,
    });
    sql("update app.public_booking_runtime set disposable=false;");
    checkpoint = "public booking browser and HTTP";
    await runPublicBookingBrowser({ browser, origin, sql, users });
    checkpoint = "private review browser and HTTP";
    await runPrivateReviewBrowser({ browser, origin, sql, users, jar });
  } catch (error) {
    throw new Error(
      `Isolated browser checkpoint ${checkpoint}: ${error.message.split("\n")[0]}`,
    );
  } finally {
    if (browser) await browser.close();
    if (server && server.exitCode === null && server.signalCode === null) {
      const closed = new Promise((resolve) => server.once("close", resolve));
      server.kill();
      await closed;
    }
    gateway.closeAllConnections();
    await new Promise((resolve) => gateway.close(resolve));
    // Verified absolute temporary target; never recurse through the dependency junction.
    const target = realpathSync(project),
      parent = realpathSync(tmpdir());
    assert.equal(path.dirname(target).toLowerCase(), parent.toLowerCase());
    assert.ok(path.basename(target).startsWith("merivo-ui-"));
    try {
      unlinkSync(path.join(target, "node_modules"));
    } catch {
      /* Build may have failed before creating the junction. */
    }
    rmSync(target, {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 200,
    });
  }
}
