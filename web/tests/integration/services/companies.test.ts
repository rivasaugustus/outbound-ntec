import { describe, it, vi, beforeEach, expect, Mock } from "vitest";

vi.mock("@/backend/services/db", () => {
  const m = () => ({ findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn() });
  const db = { company: m(), companyProspection: m(), companyBlock: m(), orgConfig: m(), week: m(), cycle: m(), $queryRaw: vi.fn(), $transaction: vi.fn() };
  db.$transaction.mockImplementation(async (fn: (tx: unknown) => unknown) => fn(db));
  return { default: db };
});
vi.mock("@/backend/services/cycles", () => ({ getCurrentPeriod: vi.fn().mockResolvedValue({ cycle: { status: "ACTIVE" }, week: { id: "w8" } }) }));

import prisma from "@/backend/services/db";
import { previewCompanies, registerCompanies, updateCompany } from "@/backend/services/companies";

const db = prisma as unknown as Record<string, Record<string, Mock>> & { $queryRaw: Mock };
const NOW = new Date("2026-11-30T15:00:00Z");
beforeEach(() => {
  vi.clearAllMocks();
  db.orgConfig.findUnique.mockResolvedValue({ companyBlockDays: 90 });
  db.companyBlock.findFirst.mockResolvedValue(null);
  db.companyProspection.findFirst.mockResolvedValue(null);
});

describe("registerCompanies (B5, B21)", () => {
  const input = { names: ["Acme Ltda", "Beta", "Gama"], sectorId: "s", gender: "SEM_ARTIGO" as const };

  it("creates new companies, re-prospects free ones, skips blocked and mine; locks each row", async () => {
    db.company.findUnique.mockImplementation(({ where }: { where: { nameKey: string } }) =>
      Promise.resolve(where.nameKey === "acme" ? null : { id: where.nameKey }));
    db.company.create.mockResolvedValue({ id: "acme" });
    // beta: another hunter worked it recently → blocked; gama: free
    db.companyProspection.findFirst.mockImplementation(({ where }: { where: { companyId: string; memberId: unknown } }) =>
      Promise.resolve(where.companyId === "beta" && typeof where.memberId === "object" ? { lastActivityAt: new Date("2026-11-20T00:00:00Z"), member: { displayName: "Bruno" } } : null));
    const r = await registerCompanies(input, "ana", "c", NOW);
    expect(r).toEqual([
      { name: "Acme Ltda", status: "created" },
      { name: "Beta", status: "skipped", reason: "Bloqueada: Bruno trabalha nela" },
      { name: "Gama", status: "prospected" },
    ]);
    expect(db.$queryRaw).toHaveBeenCalledTimes(3);
    expect(db.company.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ name: "Acme Ltda", nameKey: "acme", sectorId: "s" }) }));
    expect(db.companyProspection.create).toHaveBeenCalledTimes(2);
    expect(db.companyProspection.create).toHaveBeenCalledWith({ data: expect.objectContaining({ companyId: "acme", memberId: "ana", weekId: "w8", lastActivityAt: NOW }) });
  });

  it("skips a company the hunter already worked in the window", async () => {
    db.company.findUnique.mockResolvedValue({ id: "acme" });
    db.companyProspection.findFirst.mockImplementation(({ where }: { where: { memberId: unknown } }) => Promise.resolve(where.memberId === "ana" ? { id: "p" } : null));
    expect(await registerCompanies({ ...input, names: ["Acme"] }, "ana", "c", NOW)).toEqual([{ name: "Acme", status: "skipped", reason: "Já é sua" }]);
  });

  it("an admin without a member row can't register", async () => {
    await expect(registerCompanies(input, null, null)).rejects.toMatchObject({ status: 400 });
  });
});

describe("previewCompanies", () => {
  it("classifies new / similar / blocked / mine / free", async () => {
    db.company.findMany
      .mockResolvedValueOnce([{ id: "1", name: "Rede Bom Preço", nameKey: "rede bom preco" }, { id: "2", name: "Padaria Real", nameKey: "padaria real" }, { id: "3", name: "Clínica Vida", nameKey: "clinica vida" }])
      .mockResolvedValueOnce([{ name: "Hospital Santa Aurora", nameKey: "hospital santa aurora" }]);
    db.companyBlock.findFirst.mockImplementation(({ where }: { where: { companyId: string } }) => Promise.resolve(where.companyId === "1" ? { reason: "Já é cliente", until: null } : null));
    db.companyProspection.findFirst.mockImplementation(({ where }: { where: { companyId: string; memberId: unknown } }) =>
      Promise.resolve(where.companyId === "2" && where.memberId === "ana" ? { id: "p" } : null));
    const r = await previewCompanies("Rede Bom Preco S.A.\nPadaria Real\nClínica Vida\nHospital Santa Aurora Sul\nNova Empresa", "ana");
    expect(r.map((x) => [x.name, x.status])).toEqual([
      ["Rede Bom Preco S.A.", "blocked"], ["Padaria Real", "mine"], ["Clínica Vida", "free"],
      ["Hospital Santa Aurora Sul", "similar"], ["Nova Empresa", "new"],
    ]);
    expect(r[0].note).toBe("Bloqueada · já é cliente");
  });
});

describe("updateCompany", () => {
  it("only the prospecting hunter or leadership; name change recomputes the key", async () => {
    db.company.findUnique.mockResolvedValue({ id: "c", sectorId: "s" });
    db.companyProspection.findFirst.mockResolvedValue(null);
    await expect(updateCompany("c", { name: "X" }, { memberId: "bia", leader: false })).rejects.toMatchObject({ status: 403 });
    await updateCompany("c", { name: "Acme  Indústria Ltda" }, { memberId: null, leader: true });
    expect(db.company.update).toHaveBeenCalledWith({ where: { id: "c" }, data: { name: "Acme Indústria Ltda", nameKey: "acme industria" } });
  });

  it("changing sector clears the subsector; duplicate name → 409", async () => {
    db.company.findUnique.mockResolvedValue({ id: "c", sectorId: "s" });
    await updateCompany("c", { sectorId: "t" }, { memberId: null, leader: true });
    expect(db.company.update).toHaveBeenCalledWith({ where: { id: "c" }, data: { sectorId: "t", subsectorId: null } });
    db.company.update.mockRejectedValueOnce({ code: "P2002" });
    await expect(updateCompany("c", { name: "Beta" }, { memberId: null, leader: true })).rejects.toMatchObject({ status: 409 });
  });
});
