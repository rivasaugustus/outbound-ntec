import { describe, it, vi, beforeEach, afterEach, expect, Mock } from "vitest";
import { NextRequest } from "next/server";
import * as exportsSvc from "@/backend/services/exports";
import { as, ID, loggedOut, req } from "../../mocks/access";

vi.mock("@/backend/services/exports", () => ({ contactsCsv: vi.fn(), rankingCsv: vi.fn() }));

import * as contatos from "@/backend/api/exports/contatos/route";
import * as ranking from "@/backend/api/exports/ranking/route";

const url = (path: string) => new NextRequest(`http://localhost:3000/api/${path}`);

beforeEach(() => {
  vi.clearAllMocks();
  (exportsSvc.contactsCsv as Mock).mockResolvedValue("\"Ciclo\"\r\n");
  (exportsSvc.rankingCsv as Mock).mockResolvedValue("\"Ciclo\"\r\n");
  process.env.SHEET_EXPORT_TOKEN = "tok";
});
afterEach(() => { delete process.env.SHEET_EXPORT_TOKEN; });

describe("CSV exports", () => {
  it("token (Google Sheets): right token → CSV; wrong → 401; not configured → 503 naming the variable", async () => {
    loggedOut();
    const ok = await contatos.GET(url("exports/contatos?token=tok"));
    expect(ok.status).toBe(200);
    expect(ok.headers.get("content-type")).toContain("text/csv");
    expect(await ok.text()).toBe("\"Ciclo\"\r\n");
    expect((await contatos.GET(url("exports/contatos?token=x"))).status).toBe(401);
    delete process.env.SHEET_EXPORT_TOKEN;
    const off = await contatos.GET(url("exports/contatos?token=tok"));
    expect(off.status).toBe(503);
    expect(JSON.stringify(await off.json())).toContain("SHEET_EXPORT_TOKEN");
  });
  it("session: leadership downloads; hunters 403; logged out 401", async () => {
    loggedOut();
    expect((await contatos.GET(req("exports/contatos"))).status).toBe(401);
    as(["HUNTER"]);
    expect((await contatos.GET(req("exports/contatos"))).status).toBe(403);
    expect(exportsSvc.contactsCsv).not.toHaveBeenCalled();
    as(["LO"]);
    const r = await contatos.GET(req("exports/contatos"));
    expect(r.status).toBe(200);
    expect(r.headers.get("content-disposition")).toContain("contatos.csv");
  });
  it("ranking: view and cycle parsed (default ciclo); bad view → 400 on both paths", async () => {
    as(["CN"]);
    await ranking.GET(req("exports/ranking"));
    expect(exportsSvc.rankingCsv).toHaveBeenCalledWith("ciclo", undefined);
    await ranking.GET(req(`exports/ranking?view=semanas&cycleId=${ID}`));
    expect(exportsSvc.rankingCsv).toHaveBeenLastCalledWith("semanas", ID);
    expect((await ranking.GET(req("exports/ranking?view=x"))).status).toBe(400);
    loggedOut();
    expect((await ranking.GET(url("exports/ranking?token=tok&view=x"))).status).toBe(400);
    expect((await ranking.GET(url("exports/ranking?token=tok&view=semanas"))).status).toBe(200);
  });
});
