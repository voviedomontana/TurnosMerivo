import { resolve, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";
import config from "../../playwright.config";

describe("Playwright output cleanup boundary", () => {
  it("cleans only a dedicated child of results, never its shared root", () => {
    expect(config.outputDir).toBeTruthy();
    const child = relative(resolve("test-results"), resolve(config.outputDir!));
    expect(child).not.toBe("");
    expect(child).not.toBe("..");
    expect(child.startsWith(`..${sep}`)).toBe(false);
    expect(child.split(sep)).toHaveLength(1);
  });
  it("cannot remove operator credentials or preserved database backups", () => {
    const output = resolve(config.outputDir!);
    for (const protectedDir of [
      ".private",
      "supabase/backups",
      "test-results/staging-activation",
    ]) {
      const target = resolve(protectedDir);
      expect(target).not.toBe(output);
      expect(target.startsWith(output + sep)).toBe(false);
    }
  });
});
