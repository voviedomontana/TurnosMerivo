// The duplicate carries only a precondition, never identity or authorization.
export function ifMatchHeaders(tag: string): Record<string, string> {
  return { "If-Match": tag, "X-Merivo-If-Match": tag };
}

export function readIfMatch(headers: Headers): string | null {
  const standard = headers.get("if-match");
  const duplicate = headers.get("x-merivo-if-match");
  if (standard !== null) {
    if (duplicate !== null && duplicate !== standard)
      throw new SyntaxError("Conflicting resource preconditions");
    return standard;
  }
  // Accept a transport duplicate only on the existing, pinned Netlify candidate.
  // Each resource keeps its own tag validator and SQL version/replay checks.
  const site = process.env.SITE_ID;
  const origin = process.env.PUBLIC_BOOKING_ORIGIN;
  if (
    process.env.VERCEL === "1" ||
    !site ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      site,
    ) ||
    site !== process.env.PUBLIC_BOOKING_NETLIFY_SITE_ID ||
    site !== process.env.MERIVO_NETLIFY_BUILD_SITE_ID ||
    process.env.MERIVO_NETLIFY_BUILD_CONTEXT !== "branch-deploy" ||
    process.env.MERIVO_NETLIFY_BUILD_BRANCH !== "codex/netlify-readiness" ||
    process.env.MERIVO_NETLIFY_BUILD_ORIGIN !== origin ||
    !/^https:\/\/codex-netlify-readiness--[a-z0-9-]+\.netlify\.app$/.test(
      origin ?? "",
    ) ||
    process.env.PUBLIC_BOOKING_ENVIRONMENT !== "staging" ||
    process.env.PUBLIC_BOOKING_NETWORK_MODE !== "netlify-direct"
  )
    return null;
  return duplicate;
}
