import { describe, it, vi, beforeEach, expect, Mock } from "vitest";

vi.mock("@/backend/services/db", () => {
  const m = () => ({ findUnique: vi.fn(), findFirst: vi.fn(), findFirstOrThrow: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn(), upsert: vi.fn(), count: vi.fn() });
  const db = { cadenceStep: m(), approach: m(), messageTemplate: m(), sector: m(), persona: m(), experimentVariant: m(), $transaction: vi.fn() };
  db.$transaction.mockImplementation(async (arg: unknown) => (typeof arg === "function" ? arg(db) : arg));
  return { default: db };
});

import prisma from "@/backend/services/db";
import { saveCadence } from "@/backend/services/cadence";
import { deactivateTemplate, resolveTemplates, saveTemplate } from "@/backend/services/message-templates";

const db = prisma as unknown as Record<string, Record<string, Mock>>;
beforeEach(() => vi.clearAllMocks());

const step = (n: number, over = {}) => ({ step: n, label: `Passo ${n}`, channel: "LINKEDIN" as const, offsetBusinessDays: 1, active: true, ...over });

describe("saveCadence", () => {
  it("refuses removing steps (touches keep step numbers)", async () => {
    db.cadenceStep.findMany.mockResolvedValue([{ step: 1 }, { step: 2 }, { step: 3 }]);
    await expect(saveCadence({ steps: [step(1), step(2)] })).rejects.toMatchObject({ status: 400 });
    expect(db.cadenceStep.upsert).not.toHaveBeenCalled();
  });

  it("updates existing steps and appends new ones", async () => {
    db.cadenceStep.findMany.mockResolvedValueOnce([{ step: 1 }]).mockResolvedValueOnce([]);
    db.approach.count.mockResolvedValue(0);
    await saveCadence({ steps: [step(1, { offsetBusinessDays: 0 }), step(2, { channel: "CALL" })] });
    expect(db.cadenceStep.upsert).toHaveBeenCalledTimes(2);
    expect(db.cadenceStep.upsert).toHaveBeenCalledWith(expect.objectContaining({ where: { step: 2 }, create: expect.objectContaining({ step: 2, channel: "CALL" }) }));
  });
});

describe("saveTemplate", () => {
  beforeEach(() => {
    db.cadenceStep.findUnique.mockResolvedValue({ channel: "WHATSAPP" });
    db.sector.findUnique.mockResolvedValue({ id: "saude" });
  });

  it("new version of an existing combination keeps the code, bumps the version and deactivates the old one", async () => {
    db.messageTemplate.findFirst.mockResolvedValue({ code: "WT02", version: 3, body: "antigo", active: true });
    await saveTemplate({ step: 2, sectorId: "saude", body: "novo" });
    expect(db.messageTemplate.updateMany).toHaveBeenCalledWith({ where: { step: 2, sectorId: "saude", personaId: null, experimentVariantId: null, active: true }, data: { active: false } });
    expect(db.messageTemplate.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ code: "WT02", version: 4, body: "novo", active: true }) }));
  });

  it("first text of a combination gets v1 and a generated code", async () => {
    db.messageTemplate.findFirst.mockResolvedValue(null);
    await saveTemplate({ step: 2, sectorId: "saude", body: "novo" });
    expect(db.messageTemplate.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ version: 1, code: expect.stringMatching(/^WT02-[0-9a-f]{8}$/) }) }));
  });

  it("same text as the active version: no new version", async () => {
    db.messageTemplate.findFirst.mockResolvedValue({ code: "WT02", version: 3, body: "igual", active: true });
    await saveTemplate({ step: 2, sectorId: "saude", body: "igual" });
    expect(db.messageTemplate.create).not.toHaveBeenCalled();
  });

  it("unknown step or sector", async () => {
    db.cadenceStep.findUnique.mockResolvedValue(null);
    await expect(saveTemplate({ step: 9, body: "x" })).rejects.toMatchObject({ status: 400 });
    db.cadenceStep.findUnique.mockResolvedValue({ channel: "LINKEDIN" });
    db.sector.findUnique.mockResolvedValue(null);
    await expect(saveTemplate({ step: 1, sectorId: "nope", body: "x" })).rejects.toMatchObject({ status: 404 });
  });
});

describe("deactivateTemplate / resolveTemplates", () => {
  it("default text can't be deactivated", async () => {
    db.messageTemplate.findUnique.mockResolvedValue({ sectorId: null, personaId: null, experimentVariantId: null, active: true });
    await expect(deactivateTemplate("t")).rejects.toMatchObject({ status: 409 });
  });

  it("resolves per active step with origin", async () => {
    db.cadenceStep.findMany.mockResolvedValue([{ step: 1 }, { step: 2 }]);
    db.messageTemplate.findMany.mockResolvedValue([
      { id: "d1", step: 1, sectorId: null, personaId: null, experimentVariantId: null },
      { id: "h1", step: 1, sectorId: "hosp", personaId: null, experimentVariantId: null },
      { id: "d2", step: 2, sectorId: null, personaId: null, experimentVariantId: null },
    ]);
    const r = await resolveTemplates({ sectorId: "saude", subsectorId: "hosp" });
    expect(r.map((x) => [x.template?.id, x.origin])).toEqual([["h1", "subsector"], ["d2", "default"]]);
  });
});
