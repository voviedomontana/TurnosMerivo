// Offline allowlist. Never loads .env, contacts providers or prints environment values.
import { z } from "zod";

const env = process.env;
const checks = [
  ["netlify_build", env.NETLIFY === "true"],
  ["not_vercel", env.VERCEL !== "1"],
  ["staging_branch_context", env.CONTEXT === "branch-deploy"],
  ["approved_branch", env.BRANCH === "codex/netlify-readiness"],
  [
    "site_pinned",
    z.uuid().safeParse(env.SITE_ID).success &&
      env.SITE_ID === env.PUBLIC_BOOKING_NETLIFY_SITE_ID,
  ],
  [
    "branch_origin_pinned",
    /^https:\/\/codex-netlify-readiness--[a-z0-9-]+\.netlify\.app$/.test(
      env.DEPLOY_PRIME_URL ?? "",
    ) && env.DEPLOY_PRIME_URL === env.PUBLIC_BOOKING_ORIGIN,
  ],
  [
    "staging_only",
    env.PUBLIC_BOOKING_ENVIRONMENT === "staging" &&
      env.PUBLIC_BOOKING_NETWORK_MODE === "netlify-direct",
  ],
  ["no_pull_request", env.PULL_REQUEST === "false" && !env.REVIEW_ID],
  [
    "no_recovery_key",
    !env.BOOKING_RECOVERY_KEY && !env.PUBLIC_BOOKING_RECOVERY_KEY,
  ],
];
const passed = checks.every(([, value]) => value);
console.log(
  JSON.stringify({
    status: passed ? "STAGING_BUILD_ALLOWED" : "BLOCKED",
    contactedServices: false,
    readyForBookings: false,
    checks: checks.map(([id, value]) => ({ id, passed: Boolean(value) })),
  }),
);
process.exitCode = passed ? 0 : 2;
