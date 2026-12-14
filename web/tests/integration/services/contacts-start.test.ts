import { describe, it, vi, beforeEach, expect, Mock } from "vitest";
import { startIfReady } from "@/backend/services/contacts/start";

const m = () => ({ findUnique: vi.fn(), findFirst: vi.fn(), update: vi.fn() });
const tx = { approach: m(), companyProspection: m(), companyBlock: m(), orgConfig: m() };
const db = tx as unknown as Record<string, Record<string, Mock>>;
const NOW = new Date("2026-12-15T02:30:00Z"); // still 14/12 in São Paulo
const waiting = (o: object = {}) => ({ status: "WAITING", cadenceStartOn: null, memberId: "mari", contact: { companyId: "omint" }, ...o });
const run = () => startIfReady(tx as never, "ap", NOW);

beforeEach(() => {
  vi.clearAllMocks();
  db.orgConfig.findUnique.mockResolvedValue({ timezone: "America/Sao_Paulo", companyBlockDays: 90 });
  db.companyBlock.findFirst.mockResolvedValue(null);
  // the hunter's own prospection; nobody else works the company
  db.companyProspection.findFirst.mockImplementation(({ where }: { where: { memberId: unknown } }) => Promise.resolve(where.memberId === "mari" ? { id: "p1" } : null));
});

describe("startIfReady", () => {
  it("starts today (org timezone) with the hunter's latest prospection", async () => {
    db.approach.findUnique.mockResolvedValue(waiting());
    expect(await run()).toBe("started");
    expect(db.approach.update).toHaveBeenCalledWith({ where: { id: "ap" }, data: { status: "IN_CADENCE", cadenceStartOn: new Date("2026-12-14T00:00:00.000Z"), companyProspectionId: "p1" } });
    expect(db.companyProspection.update).toHaveBeenCalledWith({ where: { id: "p1" }, data: { lastActivityAt: NOW } });
  });
  it("leaves alone what isn't ready", async () => {
    db.approach.findUnique.mockResolvedValue(waiting({ status: "IN_CADENCE" }));
    expect(await run()).toBe("not-waiting");
    db.approach.findUnique.mockResolvedValue(waiting({ cadenceStartOn: new Date() }));
    expect(await run()).toBe("not-waiting");
    db.approach.findUnique.mockResolvedValue(waiting({ contact: { companyId: null } }));
    expect(await run()).toBe("no-company");
    db.approach.findUnique.mockResolvedValue(waiting({ memberId: "yas" }));
    expect(await run()).toBe("not-hunters-company");
    db.approach.findUnique.mockResolvedValue(waiting());
    db.companyBlock.findFirst.mockResolvedValue({ reason: "Cliente ativo", until: null });
    expect(await run()).toBe("blocked");
    expect(db.approach.update).not.toHaveBeenCalled();
  });
});
