import { describe, it, expect } from "vitest";
import { hasAnyRole, isAdminEmail, parseAdminEmails, LEADERSHIP, CONFIGURATORS, PEOPLE_ADMINS, NO_ACCESS, type Access } from "@/lib/auth/access";

const access = (roles: Access["roles"], isAdmin = false): Access => ({ memberId: "m", isAdmin, cycleId: "c", roles });

describe("hasAnyRole", () => {
  it("nega sem sessão ou sem acesso", () => {
    expect(hasAnyRole(null, LEADERSHIP)).toBe(false);
    expect(hasAnyRole(undefined)).toBe(false);
  });
  it("sem papéis exigidos, basta estar logado", () => {
    expect(hasAnyRole(NO_ACCESS)).toBe(true);
  });
  it("exige ao menos um papel do ciclo ativo", () => {
    expect(hasAnyRole(access(["HUNTER"]), LEADERSHIP)).toBe(false);
    expect(hasAnyRole(access(["CN"]), LEADERSHIP)).toBe(true);
    expect(hasAnyRole(access(["CN", "LO"]), CONFIGURATORS)).toBe(true);
    expect(hasAnyRole(access(["GC"]), CONFIGURATORS)).toBe(false);
    expect(hasAnyRole(access(["LO"]), PEOPLE_ADMINS)).toBe(true);
    expect(hasAnyRole(access(["CN"]), PEOPLE_ADMINS)).toBe(false);
  });
  it("membro sem papel no ciclo ativo não passa em nada que exija papel", () => {
    expect(hasAnyRole(access([]), LEADERSHIP)).toBe(false);
  });
  it("admin passa em tudo", () => {
    expect(hasAnyRole(access([], true), CONFIGURATORS)).toBe(true);
  });
});

describe("ADMIN_EMAILS", () => {
  it("normaliza a lista", () => {
    expect([...parseAdminEmails(" A@polijunior.com.br, ,b@polijunior.com.br ")]).toEqual(["a@polijunior.com.br", "b@polijunior.com.br"]);
    expect(parseAdminEmails(undefined).size).toBe(0);
  });
  it("compara sem caixa e espaços", () => {
    expect(isAdminEmail(" A@PoliJunior.com.br", "a@polijunior.com.br")).toBe(true);
    expect(isAdminEmail("c@polijunior.com.br", "a@polijunior.com.br")).toBe(false);
    expect(isAdminEmail(null, "a@polijunior.com.br")).toBe(false);
  });
});
