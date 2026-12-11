import { describe, expect, it } from "vitest";
import { normalizeLoginPhone, phoneLoginEmail } from "./phone-auth";

describe("phone and password identity", () => {
  it("uses the same account with formatted Brazilian phone and country code", () => {
    expect(normalizeLoginPhone("(13) 99807-1897")).toBe("13998071897");
    expect(normalizeLoginPhone("+55 13 99807-1897")).toBe("13998071897");
  });
  it("requires a valid phone with DDD", () => {
    expect(normalizeLoginPhone("998071897")).toBeNull();
    expect(normalizeLoginPhone("email@example.com")).toBeNull();
    expect(normalizeLoginPhone("00123456789")).toBeNull();
  });
  it("derives one private credential for telephone accounts", () => {
    expect(phoneLoginEmail("(13) 99807-1897")).toBe("13998071897@telefone.naylzareis.app");
    expect(phoneLoginEmail("+55 13 99807-1897")).toBe(phoneLoginEmail("13998071897"));
  });
});