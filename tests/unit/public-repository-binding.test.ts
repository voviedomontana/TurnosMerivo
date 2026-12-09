import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => {
  const tx = Object.assign(vi.fn().mockResolvedValue([]), {
    json: vi.fn((v) => v),
    unsafe: vi.fn().mockResolvedValue([{ value: true }]),
  });
  return {
    tx,
    db: {
      begin: vi.fn((run: (value: typeof tx) => Promise<unknown>) => run(tx)),
    },
  };
});
vi.mock("server-only", () => ({}));
vi.mock("@/lib/database/server", () => ({
  getAppServerDatabase: () => mocks.db,
}));
import { publicQuery } from "@/modules/public-booking/repository";
beforeEach(() => {
  mocks.tx.mockClear();
  mocks.tx.unsafe.mockClear();
});
describe("transaction-local production binding", () => {
  it("binds each production query without changing actor authorization", async () => {
    const binding = {
      origin: "https://production-fixture.netlify.app",
      siteId: "79000000-0000-4000-8000-000000000002",
      projectRef: "bbbbbbbbbbbbbbbbbbbb",
    };
    expect(
      await publicQuery(
        "select true as value",
        [],
        "synthetic-request",
        binding,
      ),
    ).toBe(true);
    expect(mocks.tx.mock.calls[1].slice(1)).toEqual([
      binding.origin,
      binding.siteId,
      binding.projectRef,
    ]);
    expect(mocks.tx.mock.calls[0][1]).toBe(
      JSON.stringify({ "x-request-id": "synthetic-request" }),
    );
  });
  it("clears all deployment settings when the next request has no binding", async () => {
    await publicQuery("select true as value", [], "another-request");
    expect(mocks.tx.mock.calls[1].slice(1)).toEqual(["", "", ""]);
    expect(mocks.tx.mock.calls[1][0].join("")).toContain("true)");
  });
});
