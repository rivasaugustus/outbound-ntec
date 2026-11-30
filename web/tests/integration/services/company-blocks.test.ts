import { describe, it, vi, beforeEach, expect, Mock } from "vitest";

vi.mock("@/backend/services/db", () => {
  const m = () => ({ findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), delete: vi.fn() });
  const db = { orgConfig: m(), companyBlock: m(), companyProspection: m(), company: m(), $transaction: vi.fn() };
  db.$transaction.mockImplementation(async (fn: (tx: unknown) => unknown) => fn(db));
  return { default: db };
});

import prisma from "@/backend/services/db";
import { createCompanyBlock, getBlockStatus, listCompanyBlocks } from "@/backend/services/company-blocks";

const db = prisma as unknown as Record<string, Record<string, Mock>>;
const NOW = new Date("2026-11-30T15:00:00Z");
const TODAY = new Date("2026-11-30T00:00:00Z");
beforeEach(() => {
  vi.clearAllMocks();
  db.orgConfig.findUnique.mockResolvedValue({ companyBlockDays: 90 });
});

describe("createCompanyBlock", () => {
  it("blocks an existing company found by normalized name", async () => {
    db.company.findUnique.mockResolvedValue({ id: "c1" });
    await createCompanyBlock({ companyName: "HOSPITAL Santa Aurora Ltda.", reason: "Já é cliente" }, "lo");
    expect(db.company.findUnique).toHaveBeenCalledWith({ where: { nameKey: "hospital santa aurora" }, select: { id: true } });
    expect(db.company.create).not.toHaveBeenCalled();
    expect(db.companyBlock.create).toHaveBeenCalledWith(expect.objectContaining({ data: { companyId: "c1", reason: "Já é cliente", until: null, createdById: "lo" } }));
  });

  it("a new company needs a sector; with it, the company is created", async () => {
    db.company.findUnique.mockResolvedValue(null);
    await expect(createCompanyBlock({ companyName: "Nova SA", reason: "x" }, "lo")).rejects.toMatchObject({ status: 400 });
    db.company.create.mockResolvedValue({ id: "c2" });
    await createCompanyBlock({ companyName: " Nova  SA ", reason: "x", sectorId: "s" }, "lo");
    expect(db.company.create).toHaveBeenCalledWith({ data: { name: "Nova SA", nameKey: "nova", sectorId: "s" }, select: { id: true } });
  });

  it("an admin without a member row can't create blocks", async () => {
    await expect(createCompanyBlock({ companyName: "X", reason: "x" }, null)).rejects.toMatchObject({ status: 400 });
  });
});

describe("getBlockStatus (B5)", () => {
  it("manual block wins", async () => {
    db.companyBlock.findFirst.mockResolvedValue({ reason: "Já é cliente", until: null });
    expect(await getBlockStatus("c", "ana", NOW, TODAY)).toEqual({ blocked: true, kind: "manual", reason: "Já é cliente", until: null });
  });

  it("another hunter's activity in the last 90 days blocks; frees 90 days after it", async () => {
    db.companyBlock.findFirst.mockResolvedValue(null);
    const last = new Date("2026-10-01T12:00:00Z");
    db.companyProspection.findFirst.mockResolvedValue({ lastActivityAt: last, member: { displayName: "Bruno" } });
    const s = await getBlockStatus("c", "ana", NOW, TODAY);
    expect(s).toEqual({ blocked: true, kind: "worked", by: "Bruno", freesAt: new Date("2026-12-30T12:00:00Z") });
    expect(db.companyProspection.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { companyId: "c", memberId: { not: "ana" }, lastActivityAt: { gte: new Date("2026-09-01T15:00:00Z") } },
    }));
  });

  it("free when nothing applies (including the hunter's own company)", async () => {
    db.companyBlock.findFirst.mockResolvedValue(null);
    db.companyProspection.findFirst.mockResolvedValue(null);
    expect(await getBlockStatus("c", "ana", NOW, TODAY)).toEqual({ blocked: false });
  });
});

describe("listCompanyBlocks", () => {
  it("automatic list shows when each company frees up", async () => {
    db.companyBlock.findMany.mockResolvedValue([]);
    db.companyProspection.findMany.mockResolvedValue([{ lastActivityAt: new Date("2026-11-20T10:00:00Z"), company: { id: "c", name: "Acme" }, member: { id: "b", displayName: "Bruno" } }]);
    const r = await listCompanyBlocks(NOW, TODAY);
    expect(r.blockDays).toBe(90);
    expect(r.automatic[0].freesAt).toEqual(new Date("2027-02-18T10:00:00Z"));
  });
});
