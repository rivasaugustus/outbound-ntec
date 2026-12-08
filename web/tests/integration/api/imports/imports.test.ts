import { describe, it, vi, beforeEach, expect, Mock } from "vitest";
import * as svc from "@/backend/services/imports";
import { as, ID, loggedOut, req } from "../../mocks/access";

vi.mock("@/backend/services/imports", () => ({ previewImport: vi.fn(), commitImport: vi.fn() }));

import { POST as commit } from "@/backend/api/imports/route";
import { POST as preview } from "@/backend/api/imports/preview/route";

beforeEach(() => vi.clearAllMocks());
const row = { name: "Ana", headline: "CEO na Acme", jobTitle: "CEO", connectedAt: "2026-11-26", companyId: ID, personaId: null };

describe("/api/imports", () => {
  it("preview: prospectors only; passes text, date, member and cycle", async () => {
    loggedOut();
    expect((await preview(req("x", "POST", { text: "x" }))).status).toBe(401);
    as(["CN"]);
    expect((await preview(req("x", "POST", { text: "x" }))).status).toBe(403);
    as(["HUNTER"]);
    (svc.previewImport as Mock).mockResolvedValue([]);
    expect((await preview(req("x", "POST", { text: "Ana\nCEO", fromDate: "2026-11-17" }))).status).toBe(200);
    expect(svc.previewImport).toHaveBeenCalledWith("Ana\nCEO", "2026-11-17", "m", "c");
  });

  it("preview: 400 on empty text or a bad date", async () => {
    as(["HUNTER"]);
    expect((await preview(req("x", "POST", { text: "" }))).status).toBe(400);
    expect((await preview(req("x", "POST", { text: "x", fromDate: "17/11/2026" }))).status).toBe(400);
  });

  it("commit: prospectors only; 201 with member and cycle", async () => {
    as(["GC"]);
    expect((await commit(req("x", "POST", { rows: [row] }))).status).toBe(403);
    as(["INGRESSANTE"]);
    (svc.commitImport as Mock).mockResolvedValue({ imported: 1 });
    expect((await commit(req("x", "POST", { rows: [row] }))).status).toBe(201);
    expect(svc.commitImport).toHaveBeenCalledWith({ rows: [row] }, "m", "c");
  });

  it("commit: 400 with no rows", async () => {
    as(["HUNTER"]);
    expect((await commit(req("x", "POST", { rows: [] }))).status).toBe(400);
  });
});
