import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  agentRules: false,
  // Local links use 127.0.0.1; Next dev defaults to trusting localhost.
  allowedDevOrigins: ["127.0.0.1"],
  // These identifiers are public and intentionally embedded in the artifact.
  // Never add credentials or spread process.env into this object.
  env: {
    MERIVO_NETLIFY_BUILD_SITE_ID:
      process.env.NETLIFY === "true" ? (process.env.SITE_ID ?? "") : "",
    MERIVO_NETLIFY_BUILD_CONTEXT:
      process.env.NETLIFY === "true" ? (process.env.CONTEXT ?? "") : "",
    MERIVO_NETLIFY_BUILD_BRANCH:
      process.env.NETLIFY === "true" ? (process.env.BRANCH ?? "") : "",
    MERIVO_NETLIFY_BUILD_ORIGIN:
      process.env.NETLIFY === "true"
        ? (process.env.DEPLOY_PRIME_URL ?? "")
        : "",
  },
};
export default nextConfig;
