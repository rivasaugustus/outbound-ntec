import { describe, it, expect, afterEach } from "vitest";
import { getAllowedEmailDomain, isAllowedEmail } from "@/lib/auth/allowed-domain";

describe("isAllowedEmail", () => {
  afterEach(() => {
    delete process.env.ALLOWED_EMAIL_DOMAIN;
  });

  it("accepts the default domain, case and spaces ignored", () => {
    expect(isAllowedEmail("fulano@polijunior.com.br")).toBe(true);
    expect(isAllowedEmail("  Fulano@PoliJunior.com.br ")).toBe(true);
  });

  it("rejects other domains and look-alikes", () => {
    expect(isAllowedEmail("fulano@gmail.com")).toBe(false);
    expect(isAllowedEmail("fulano@polijunior.com.br.evil.com")).toBe(false);
    expect(isAllowedEmail("fulano@sub.polijunior.com.br")).toBe(false);
    expect(isAllowedEmail("polijunior.com.br@gmail.com")).toBe(false);
  });

  it("rejects empty or malformed values", () => {
    expect(isAllowedEmail(undefined)).toBe(false);
    expect(isAllowedEmail("")).toBe(false);
    expect(isAllowedEmail("@polijunior.com.br")).toBe(false);
  });

  it("uses ALLOWED_EMAIL_DOMAIN when set (forks)", () => {
    process.env.ALLOWED_EMAIL_DOMAIN = "Outra.com";
    expect(getAllowedEmailDomain()).toBe("outra.com");
    expect(isAllowedEmail("a@outra.com")).toBe(true);
    expect(isAllowedEmail("a@polijunior.com.br")).toBe(false);
  });
});
