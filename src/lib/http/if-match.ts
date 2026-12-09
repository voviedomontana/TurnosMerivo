import { matchesNetlifyDeployment } from "./netlify-deployment";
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
  // Accept a transport duplicate only on an explicitly bound Netlify deployment.
  // Each resource keeps its own tag validator and SQL version/replay checks.
  if (!matchesNetlifyDeployment()) return null;
  return duplicate;
}
