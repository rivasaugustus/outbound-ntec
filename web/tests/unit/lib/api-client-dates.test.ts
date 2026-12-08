import { describe, it, expect, vi, afterEach } from "vitest";
import { api, ApiClientError, errorMessage } from "@/lib/api-client";
import { addDays, ddmm, ddmmyyyy, isoDate, todayYmd } from "@/lib/date-only";

describe("errorMessage", () => {
  it("reads both error shapes", () => {
    expect(errorMessage({ error: "Acesso negado - Permissões insuficientes" }, 403)).toBe("Acesso negado - Permissões insuficientes");
    expect(errorMessage({ error: { message: "As datas se sobrepõem" } }, 409)).toBe("As datas se sobrepõem");
    expect(errorMessage(null, 502)).toBe("Erro no servidor. Tente de novo.");
    expect(errorMessage({}, 404)).toBe("Erro 404");
  });
});

describe("api", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("returns JSON on success and throws ApiClientError with status and message", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ ok: 1 }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: { message: "Já existe um período ativo" } }), { status: 409 })));
    expect(await api.get("/api/x")).toEqual({ ok: 1 });
    await expect(api.post("/api/x")).rejects.toEqual(new ApiClientError(409, "Já existe um período ativo"));
  });
});

describe("date-only helpers", () => {
  const iso = "2026-11-24T00:00:00.000Z";
  it("slices without timezone drift", () => {
    expect(isoDate(iso)).toBe("2026-11-24");
    expect(ddmm(iso)).toBe("24/11");
    expect(ddmmyyyy(iso)).toBe("24/11/2026");
  });
  it("adds days across months and years", () => {
    expect(addDays("2026-11-24", 7)).toBe("2026-12-01");
    expect(addDays("2026-12-28", 7)).toBe("2027-01-04");
  });
  it("today in São Paulo", () => {
    expect(todayYmd("America/Sao_Paulo", new Date("2026-12-01T02:00:00Z"))).toBe("2026-11-30");
  });
});
