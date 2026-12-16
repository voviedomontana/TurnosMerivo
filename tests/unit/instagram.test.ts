import { describe, expect, it } from "vitest";
import { instagramHandle } from "@/modules/customers/instagram";

describe("Instagram handle", () => {
  it.each([
    ["@Session.Barber", "Session.Barber"],
    ["  user_1 ", "user_1"],
    ["https://www.instagram.com/user_1/?igsh=abc", "user_1"],
    ["instagram.com/user.name", "user.name"],
    ["m.instagram.com/user#x", "user"],
  ])("reads %s", (value, handle) => {
    expect(instagramHandle(value)).toBe(handle);
  });
  it.each(["", "@", "no tengo", "ñandú", "a".repeat(31), "user@mail.com"])(
    "rejects %s",
    (value) => {
      expect(instagramHandle(value)).toBeNull();
    },
  );
});
