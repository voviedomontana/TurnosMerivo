// Deployment metadata is public. It never grants user or tenant authority.
export function matchesNetlifyDeployment(
  env: Record<string, string | undefined> = process.env,
): boolean {
  const site = env.SITE_ID;
  const origin = env.PUBLIC_BOOKING_ORIGIN;
  if (
    env.VERCEL === "1" ||
    !site ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      site,
    ) ||
    site !== env.PUBLIC_BOOKING_NETLIFY_SITE_ID ||
    site !== process.env.MERIVO_NETLIFY_BUILD_SITE_ID ||
    origin !== process.env.MERIVO_NETLIFY_BUILD_ORIGIN ||
    env.PUBLIC_BOOKING_NETWORK_MODE !== "netlify-direct"
  )
    return false;
  if (env.PUBLIC_BOOKING_ENVIRONMENT === "staging")
    return (
      process.env.MERIVO_NETLIFY_BUILD_CONTEXT === "branch-deploy" &&
      process.env.MERIVO_NETLIFY_BUILD_BRANCH === "codex/netlify-readiness" &&
      /^https:\/\/codex-netlify-readiness--[a-z0-9-]+\.netlify\.app$/.test(
        origin ?? "",
      )
    );
  const ref = env.SUPABASE_PROJECT_REF;
  return (
    env.PUBLIC_BOOKING_ENVIRONMENT === "production" &&
    process.env.MERIVO_NETLIFY_BUILD_CONTEXT === "production" &&
    process.env.MERIVO_NETLIFY_BUILD_BRANCH === "codex/production-readiness" &&
    /^https:\/\/[a-z0-9]+(?:-[a-z0-9]+)*\.netlify\.app$/.test(origin ?? "") &&
    site !== "6900a7eb-b40b-420d-a283-d3ad1827b6cb" &&
    /^[a-z]{20}$/.test(ref ?? "") &&
    ref !== "kuqtskhtsvpluhalxiav" &&
    ref !== "aadrzawmzrstpyuluxqk" &&
    ref === process.env.MERIVO_NETLIFY_BUILD_DATABASE_REF &&
    env.NEXT_PUBLIC_SUPABASE_URL === `https://${ref}.supabase.co`
  );
}
