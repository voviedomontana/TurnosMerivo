import { describe, expect, it } from "vitest";
import {
  decodeNoticeCursor,
  encodeNoticeCursor,
  noticeQuery,
  staffNotice,
} from "@/modules/notices/schemas";

describe("staff notice schemas", () => {
  it("round-trips an opaque keyset cursor", () => {
    const value = {
      before: "2026-12-13T14:00:00.123456+00:00",
      before_id: "6f1c1a52-0d7b-4b7a-9d55-2f4b2f1e0c11",
    };
    const cursor = encodeNoticeCursor(value);
    expect(cursor).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(noticeQuery.parse({ cursor }).cursor).toBe(cursor);
    expect(decodeNoticeCursor(cursor)).toEqual(value);
    expect(() =>
      decodeNoticeCursor(encodeNoticeCursor({ ...value, before_id: "x" })),
    ).toThrow();
  });
  it("rejects extra or private fields in a notice", () => {
    const notice = {
      id: "6f1c1a52-0d7b-4b7a-9d55-2f4b2f1e0c11",
      appointment_id: "6f1c1a52-0d7b-4b7a-9d55-2f4b2f1e0c12",
      event_type: "created",
      origin: "public",
      created_at: "2026-12-13T14:00:00+00:00",
      starts_at: "2026-12-15T14:00:00+00:00",
      previous_starts_at: null,
      service_name: "Corte",
      staff_name: "Lucas",
      customer_name: "Cliente",
      unread: true,
    };
    expect(staffNotice.parse(notice)).toEqual(notice);
    expect(() => staffNotice.parse({ ...notice, phone_raw: "1" })).toThrow();
    expect(() => noticeQuery.parse({ limit: "101" })).toThrow();
  });
});
