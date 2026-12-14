import { describe, it, vi, beforeEach, expect, Mock } from "vitest";

vi.mock("@/backend/services/db", () => {
  const m = () => ({ findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn() });
  const db = { companyProspection: m(), approach: m(), persona: m(), contact: m(), week: m(), companyBlock: m(), orgConfig: m(), $transaction: vi.fn() };
  db.$transaction.mockImplementation(async (fn: (tx: unknown) => unknown) => fn(db));
  return { default: db };
});
vi.mock("@/backend/services/companies", () => ({ resolveWeek: vi.fn().mockResolvedValue("w8") }));
// current week S8 of cycle c1: the expected lot is S7
vi.mock("@/backend/services/cycles", () => ({ getCurrentPeriod: vi.fn().mockResolvedValue({ cycle: { id: "c1" }, week: { id: "w8", number: 8 } }) }));
vi.mock("@/backend/services/personas", () => ({
  loadCompiledRules: vi.fn().mockResolvedValue({
    defaultCode: "owner_operacao", labels: new Map(),
    rules: [{ personaCode: "owner_tecnologia", re: /(?<![a-z0-9])(ti|cto)(?![a-z0-9])/ }, { personaCode: "patrocinador_executivo", re: /(?<![a-z0-9])(ceo|diretor)/ }],
  }),
}));

import prisma from "@/backend/services/db";
import { commitImport, previewImport } from "@/backend/services/imports";

const db = prisma as unknown as Record<string, Record<string, Mock>>;
const NOW = new Date("2026-11-30T15:00:00Z");
const personas = [{ id: "p-op", code: "owner_operacao", label: "Owner da Operação" }, { id: "p-ti", code: "owner_tecnologia", label: "Owner da Tecnologia" }, { id: "p-ex", code: "patrocinador_executivo", label: "Patrocinador Executivo" }];
const page = (rows: [string, string, string][]) => rows.map(([n, h, d]) => `Foto do perfil de ${n}\n${n}\n${h}\nConexão feita em ${d}\nEnviar mensagem`).join("\n");

beforeEach(() => {
  vi.clearAllMocks();
  db.persona.findMany.mockResolvedValue(personas);
  db.orgConfig.findUnique.mockResolvedValue({ companyBlockDays: 90 });
  db.companyBlock.findFirst.mockResolvedValue(null);
  db.companyProspection.findFirst.mockResolvedValue(null);
});

describe("previewImport (old buildImportRows cases)", () => {
  it("duplicates (already imported or repeated in the text), date filter, company and persona suggestions", async () => {
    db.companyProspection.findMany.mockResolvedValue([{ company: { id: "c-alfa", name: "Alfa", nameKey: "alfa" } }]);
    db.approach.findMany.mockResolvedValue([{ contact: { name: "Ana Souza", headline: "CEO na Beta" } }]);
    const text = page([
      ["Ana Souza", "CEO na Beta", "10 de novembro de 2026"],
      ["Bruno Lima", "Diretor de TI na Alfa", "26 de novembro de 2026"],
      ["Bruno Lima", "Diretor de TI na Alfa", "26 de novembro de 2026"],
      ["Carla Dias", "Gerente de Operações na Gerdau", "1 de novembro de 2026"],
    ]);
    const r = await previewImport(text, "2026-11-05", "ana", "c1", NOW);
    expect(r.map((x) => [x.name, x.status])).toEqual([["Ana Souza", "duplicate"], ["Bruno Lima", "new"], ["Bruno Lima", "duplicate"], ["Carla Dias", "filtered"]]);
    expect(r[1]).toMatchObject({ jobTitle: "Diretor de TI", company: { id: "c-alfa", name: "Alfa" }, companyGuess: null, persona: { id: "p-ti" } });
    expect(r[3]).toMatchObject({ company: null, companyGuess: "Gerdau", persona: { id: "p-op" } });
  });

  it("lot of the suggested company: S7 (n-1) is expected; the same week S8 is flagged; latest prospection asked first", async () => {
    db.companyProspection.findMany.mockResolvedValue([
      { company: { id: "c-alfa", name: "Alfa", nameKey: "alfa" }, week: { number: 7, cycleId: "c1" } },
      { company: { id: "c-beta", name: "Beta", nameKey: "beta" }, week: { number: 8, cycleId: "c1" } },
      { company: { id: "c-gama", name: "Gama", nameKey: "gama" }, week: null },
    ]);
    db.approach.findMany.mockResolvedValue([]);
    const r = await previewImport(page([["Bruno", "CEO na Alfa", "26 de novembro de 2026"], ["Clara", "CEO na Beta", "26 de novembro de 2026"], ["Davi", "CEO na Gama", "26 de novembro de 2026"], ["Eva", "CEO na Zeta", "26 de novembro de 2026"]]), null, "ana", "c1", NOW);
    expect(r.map((x) => x.lot)).toEqual([{ number: 7, expected: true }, { number: 8, expected: false }, null, null]);
    expect(db.companyProspection.findMany.mock.calls[0][0].orderBy).toEqual([{ prospectedOn: "desc" }, { lastActivityAt: "desc" }]);
  });

  it("a suggested company that is blocked marks the row", async () => {
    db.companyProspection.findMany.mockResolvedValue([{ company: { id: "c-alfa", name: "Alfa", nameKey: "alfa" } }]);
    db.approach.findMany.mockResolvedValue([]);
    db.companyBlock.findFirst.mockResolvedValue({ reason: "Já é cliente", until: null });
    const r = await previewImport(page([["Bruno", "CEO na Alfa", "26 de novembro de 2026"]]), null, "ana", "c1", NOW);
    expect(r[0]).toMatchObject({ status: "blocked", blockedNote: "Bloqueada · já é cliente" });
  });

  it("an undated contact of a blocked company is blocked, not just undated", async () => {
    db.companyProspection.findMany.mockResolvedValue([{ company: { id: "c-alfa", name: "Alfa", nameKey: "alfa" } }]);
    db.approach.findMany.mockResolvedValue([]);
    db.companyBlock.findFirst.mockResolvedValue({ reason: "Já é cliente", until: null });
    const r = await previewImport("Foto do perfil de Bruno\nBruno\nCEO na Alfa\nEnviar mensagem", "2026-11-01", "ana", "c1", NOW);
    expect(r[0]).toMatchObject({ status: "blocked", connectedAt: null });
  });

  it("only blank lines → nothing; text without the page format still yields rows (old parser behavior)", async () => {
    expect(await previewImport("\n\n  \n", null, "ana", "c1", NOW)).toEqual([]);
    db.companyProspection.findMany.mockResolvedValue([]);
    db.approach.findMany.mockResolvedValue([]);
    const r = await previewImport("texto qualquer sem formato", "2026-11-01", "ana", "c1", NOW);
    expect(r.map((x) => x.status)).toEqual(["noDate"]); // flagged, but importable (not out of the filter)
  });
});

describe("commitImport", () => {
  const row = (over = {}) => ({ name: "Bruno Lima", headline: "Diretor de TI na Alfa", jobTitle: "Diretor de TI", connectedAt: "2026-11-26", companyId: "c-alfa", personaId: null, ...over });
  beforeEach(() => {
    db.week.findUniqueOrThrow.mockResolvedValue({ cycleId: "c26" });
    db.contact.create.mockResolvedValue({ id: "new-contact" });
  });

  it("with a company: new contact, approach in cadence from today, prospection activity extended", async () => {
    db.companyProspection.findFirst.mockImplementation(({ where }: { where: { memberId: unknown } }) => Promise.resolve(where.memberId === "ana" ? { id: "pros-1" } : null));
    db.contact.findFirst.mockResolvedValue(null);
    const r = await commitImport({ rows: [row()] }, "ana", "c26", NOW);
    expect(r).toEqual({ imported: 1, inCadence: 1, withoutCompany: 0, skipped: [] });
    expect(db.contact.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ nameKey: "bruno lima", companyId: "c-alfa", personaSuggestedId: "p-ti", personaId: null }) }));
    expect(db.approach.create).toHaveBeenCalledWith({ data: expect.objectContaining({ memberId: "ana", cycleId: "c26", weekId: "w8", companyProspectionId: "pros-1", status: "IN_CADENCE", connectedOn: new Date("2026-11-26T00:00:00.000Z") }) });
    expect(db.companyProspection.update).toHaveBeenCalledWith({ where: { id: "pros-1" }, data: { lastActivityAt: NOW } });
  });

  it("reuses the contact by name + company (B6), but not twice in the same cycle", async () => {
    db.companyProspection.findFirst.mockImplementation(({ where }: { where: { memberId: unknown } }) => Promise.resolve(where.memberId === "ana" ? { id: "pros-1" } : null));
    db.contact.findFirst.mockResolvedValue({ id: "old-contact" });
    db.approach.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: "a" });
    const r = await commitImport({ rows: [row(), row()] }, "ana", "c26", NOW);
    expect(db.contact.create).not.toHaveBeenCalled();
    expect(r).toEqual({ imported: 1, inCadence: 1, withoutCompany: 0, skipped: [{ name: "Bruno Lima", reason: "Já importado neste ciclo" }] });
  });

  it("without a company: waits 'sem empresa'; chosen persona wins over the suggestion", async () => {
    const r = await commitImport({ rows: [row({ companyId: null, personaId: "p-ex" })] }, "ana", "c26", NOW);
    expect(r).toMatchObject({ imported: 1, inCadence: 0, withoutCompany: 1 });
    expect(db.contact.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ companyId: null, personaId: "p-ex", personaSuggestedId: "p-ti" }) }));
    expect(db.approach.create).toHaveBeenCalledWith({ data: expect.objectContaining({ status: "WAITING", cadenceStartOn: null, companyProspectionId: null }) });
  });

  it("skips a company that isn't the hunter's or became blocked", async () => {
    db.companyProspection.findFirst.mockResolvedValue(null);
    const r1 = await commitImport({ rows: [row()] }, "ana", "c26", NOW);
    expect(r1.skipped).toEqual([{ name: "Bruno Lima", reason: "A empresa não é sua: cadastre-a em Empresas" }]);
    db.companyProspection.findFirst.mockImplementation(({ where }: { where: { memberId: unknown } }) =>
      Promise.resolve(where.memberId === "ana" ? { id: "pros-1" } : { lastActivityAt: new Date("2026-11-25T00:00:00Z"), member: { displayName: "Carla" } }));
    const r2 = await commitImport({ rows: [row()] }, "ana", "c26", NOW);
    expect(r2.skipped).toEqual([{ name: "Bruno Lima", reason: "Empresa bloqueada: Carla trabalha nela" }]);
    expect(db.approach.create).not.toHaveBeenCalled();
  });
});
