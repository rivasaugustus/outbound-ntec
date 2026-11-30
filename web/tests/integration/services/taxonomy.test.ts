import { describe, it, vi, beforeEach, expect, Mock } from "vitest";

vi.mock("@/backend/services/db", () => {
  const m = () => ({ findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn(), delete: vi.fn(), deleteMany: vi.fn(), createMany: vi.fn(), count: vi.fn() });
  return { default: { sector: m(), companySize: m(), persona: m(), personaRule: m(), $transaction: vi.fn(async (ops: unknown[]) => ops) } };
});

import prisma from "@/backend/services/db";
import { createSector, deleteSector, listSectors } from "@/backend/services/sectors";
import { deleteCompanySize } from "@/backend/services/company-sizes";
import { loadCompiledRules, replacePersonaRules, suggestPersonaFor, updatePersona } from "@/backend/services/personas";

const db = prisma as unknown as Record<string, Record<string, Mock>> & { $transaction: Mock };
beforeEach(() => vi.clearAllMocks());

const zero = { children: 0, companiesAsSector: 0, companiesAsSubsector: 0, allocationsSector: 0, allocationsSubsector: 0, templates: 0 };

describe("sectors", () => {
  it("lists the tree with company counts", async () => {
    db.sector.findMany.mockResolvedValue([{ id: "s", name: "Saúde", _count: { companiesAsSector: 5, companiesAsSubsector: 0 },
      children: [{ id: "h", name: "Hospitais", _count: { companiesAsSector: 0, companiesAsSubsector: 3 } }] }]);
    expect(await listSectors()).toEqual([{ id: "s", name: "Saúde", companies: 5, subsectors: [{ id: "h", name: "Hospitais", companies: 3 }] }]);
  });

  it("a subsector cannot have children (two levels)", async () => {
    db.sector.findUnique.mockResolvedValue({ parentId: "s" });
    await expect(createSector({ name: "X", parentId: "h" })).rejects.toMatchObject({ status: 400 });
    db.sector.findUnique.mockResolvedValue({ parentId: null });
    await createSector({ name: "Clínicas", parentId: "s" });
    expect(db.sector.create).toHaveBeenCalledWith({ data: { name: "Clínicas", parentId: "s" } });
  });

  it("deletes only an unused sector without subsectors", async () => {
    db.sector.findUnique.mockResolvedValue({ _count: { ...zero, children: 1 } });
    await expect(deleteSector("s")).rejects.toMatchObject({ status: 409 });
    db.sector.findUnique.mockResolvedValue({ _count: { ...zero, allocationsSector: 2 } });
    await expect(deleteSector("s")).rejects.toMatchObject({ status: 409, message: expect.stringMatching(/desative/) });
    db.sector.findUnique.mockResolvedValue({ _count: zero });
    await deleteSector("s");
    expect(db.sector.delete).toHaveBeenCalledWith({ where: { id: "s" } });
  });
});

describe("company sizes", () => {
  it("in use → 409", async () => {
    db.companySize.findUnique.mockResolvedValue({ _count: { companies: 4 } });
    await expect(deleteCompanySize("p")).rejects.toMatchObject({ status: 409 });
  });
});

describe("personas", () => {
  it("setting a new default clears the old one in the same transaction", async () => {
    db.persona.findUnique.mockResolvedValue({ isDefault: false });
    db.persona.update.mockReturnValue("updated");
    await updatePersona("p2", { isDefault: true });
    expect(db.persona.updateMany).toHaveBeenCalledWith({ where: { isDefault: true, id: { not: "p2" } }, data: { isDefault: false } });
    expect(db.$transaction).toHaveBeenCalled();
  });

  it("the default persona cannot be deactivated", async () => {
    db.persona.findUnique.mockResolvedValue({ isDefault: true });
    await expect(updatePersona("p1", { active: false })).rejects.toMatchObject({ status: 409 });
  });

  it("replacing rules checks the personas exist", async () => {
    db.persona.count.mockResolvedValue(0);
    await expect(replacePersonaRules({ rules: [{ personaId: "x", pattern: "a", priority: 1 }] })).rejects.toMatchObject({ status: 400 });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  const personasDb = [
    { code: "c_level", label: "C-Level", isDefault: false, rules: [{ pattern: "\\b(ceo|diretor)", priority: 1 }] },
    { code: "owner_operacao", label: "Owner da Operação", isDefault: false, rules: [{ pattern: "\\b(gerente|coordenador)", priority: 2 }] },
    { code: "outros", label: "Outros", isDefault: true, rules: [] },
  ];

  it("suggests by job title first, then headline, else the default (accents ignored)", async () => {
    db.persona.findMany.mockResolvedValue(personasDb);
    expect(await suggestPersonaFor("Diretor de Operações")).toEqual({ code: "c_level", label: "C-Level", source: "jobTitle" });
    expect(await suggestPersonaFor("Analista", "Coordenadora de Logística")).toMatchObject({ code: "owner_operacao", source: "headline" });
    expect(await suggestPersonaFor("Estagiário", null)).toMatchObject({ code: "outros", source: "default" });
  });

  it("no active default persona → 409", async () => {
    db.persona.findMany.mockResolvedValue(personasDb.slice(0, 2));
    await expect(loadCompiledRules()).rejects.toMatchObject({ status: 409 });
  });
});
