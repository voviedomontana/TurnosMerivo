// Offline allowlist. Never loads .env, contacts providers or prints environment values.
import { z } from "zod";

const env = process.env;
const production = env.PUBLIC_BOOKING_ENVIRONMENT === "production";
const ref = env.SUPABASE_PROJECT_REF;
// Netlify URL identifies the main site; DEPLOY_PRIME_URL may be a branch alias.
const buildOrigin = production ? env.URL : env.DEPLOY_PRIME_URL;
const checks = [
  ["netlify_build", env.NETLIFY === "true"],
  ["not_vercel", env.VERCEL !== "1"],
  [
    "approved_context",
    env.CONTEXT === (production ? "production" : "branch-deploy"),
  ],
  [
    "approved_branch",
    env.BRANCH ===
      (production ? "codex/production-readiness" : "codex/netlify-readiness"),
  ],
  [
    "site_pinned",
    z.uuid().safeParse(env.SITE_ID).success &&
      env.SITE_ID === env.PUBLIC_BOOKING_NETLIFY_SITE_ID &&
      (!production || env.SITE_ID !== "6900a7eb-b40b-420d-a283-d3ad1827b6cb"),
  ],
  [
    "branch_origin_pinned",
    (production
      ? /^https:\/\/[a-z0-9]+(?:-[a-z0-9]+)*\.netlify\.app$/
      : /^https:\/\/codex-netlify-readiness--[a-z0-9-]+\.netlify\.app$/
    ).test(buildOrigin ?? "") && buildOrigin === env.PUBLIC_BOOKING_ORIGIN,
  ],
  [
    "explicit_environment",
    ["staging", "production"].includes(env.PUBLIC_BOOKING_ENVIRONMENT) &&
      env.PUBLIC_BOOKING_NETWORK_MODE === "netlify-direct",
  ],
  [
    "production_database_separate",
    !production ||
      (/^[a-z]{20}$/.test(ref ?? "") &&
        !["kuqtskhtsvpluhalxiav", "aadrzawmzrstpyuluxqk"].includes(ref) &&
        env.NEXT_PUBLIC_SUPABASE_URL === `https://${ref}.supabase.co`),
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
    status: passed
      ? production
        ? "PRODUCTION_BUILD_ALLOWED"
        : "STAGING_BUILD_ALLOWED"
      : "BLOCKED",
    contactedServices: false,
    readyForBookings: false,
    checks: checks.map(([id, value]) => ({ id, passed: Boolean(value) })),
  }),
);
process.exitCode = passed ? 0 : 2;
