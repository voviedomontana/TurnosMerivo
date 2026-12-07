import { afterEach, describe, expect, it, vi } from "vitest";
import { ifMatchHeaders, readIfMatch } from "@/lib/http/if-match";

afterEach(() => vi.unstubAllEnvs());
function netlify() {
  for (const [key, value] of Object.entries({
    SITE_ID: "6900a7eb-b40b-420d-a283-d3ad1827b6cb",
    PUBLIC_BOOKING_NETLIFY_SITE_ID: "6900a7eb-b40b-420d-a283-d3ad1827b6cb",
    MERIVO_NETLIFY_BUILD_SITE_ID: "6900a7eb-b40b-420d-a283-d3ad1827b6cb",
    MERIVO_NETLIFY_BUILD_CONTEXT: "branch-deploy",
    MERIVO_NETLIFY_BUILD_BRANCH: "codex/netlify-readiness",
    MERIVO_NETLIFY_BUILD_ORIGIN:
      "https://codex-netlify-readiness--merivo-fixture.netlify.app",
    PUBLIC_BOOKING_ORIGIN:
      "https://codex-netlify-readiness--merivo-fixture.netlify.app",
    PUBLIC_BOOKING_ENVIRONMENT: "staging",
    PUBLIC_BOOKING_NETWORK_MODE: "netlify-direct",
    VERCEL: "",
  }))
    vi.stubEnv(key, value);
}
describe("resource precondition transport", () => {
  it.each(['"7"', '"12:0"'])(
    "duplicates the exact caller precondition %s",
    (tag) => {
      expect(ifMatchHeaders(tag)).toEqual({
        "If-Match": tag,
        "X-Merivo-If-Match": tag,
      });
    },
  );
  it("preserves the standard header on every host", () => {
    expect(readIfMatch(new Headers({ "If-Match": '"4"' }))).toBe('"4"');
  });
  it("never supplies an implicit current or default version", () => {
    netlify();
    expect(readIfMatch(new Headers())).toBeNull();
  });
  it("accepts the duplicate only on the pinned Netlify staging build", () => {
    netlify();
    expect(readIfMatch(new Headers({ "X-Merivo-If-Match": '"9"' }))).toBe(
      '"9"',
    );
  });
  it.each([
    ["SITE_ID", "another-site"],
    ["PUBLIC_BOOKING_NETLIFY_SITE_ID", "another-site"],
    ["MERIVO_NETLIFY_BUILD_SITE_ID", "another-site"],
    ["MERIVO_NETLIFY_BUILD_CONTEXT", "production"],
    ["MERIVO_NETLIFY_BUILD_BRANCH", "main"],
    ["MERIVO_NETLIFY_BUILD_ORIGIN", "https://untrusted.example"],
    ["PUBLIC_BOOKING_ENVIRONMENT", "production"],
    ["PUBLIC_BOOKING_NETWORK_MODE", "vercel-direct"],
    ["VERCEL", "1"],
  ])("rejects a duplicate with mismatched %s", (name, value) => {
    netlify();
    vi.stubEnv(name, value);
    expect(readIfMatch(new Headers({ "X-Merivo-If-Match": '"9"' }))).toBeNull();
  });
  it("does not accept the duplicate on a local or unspecified host", () => {
    vi.stubEnv("SITE_ID", "");
    expect(readIfMatch(new Headers({ "X-Merivo-If-Match": '"9"' }))).toBeNull();
  });
  it("rejects disagreement instead of choosing a version", () => {
    netlify();
    expect(() =>
      readIfMatch(
        new Headers({
          "If-Match": '"2"',
          "X-Merivo-If-Match": '"3"',
        }),
      ),
    ).toThrow(SyntaxError);
  });
  it("passes malformed tags through to the existing resource validator", () => {
    netlify();
    expect(readIfMatch(new Headers({ "X-Merivo-If-Match": 'W/"3"' }))).toBe(
      'W/"3"',
    );
  });
});
