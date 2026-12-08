import { describe, it, vi, beforeEach, expect, Mock } from "vitest";
import * as svc from "@/backend/services/members";
import { as, loggedOut, req } from "../../mocks/access";
import { conflict } from "@/utils/api/server/apiError";

vi.mock("@/backend/services/members", () => ({ setMyGender: vi.fn() }));

import { PATCH } from "@/backend/api/members/me/route";

describe("PATCH /api/members/me", () => {
  beforeEach(() => vi.clearAllMocks());

  it("401 logged out", async () => {
    loggedOut();
    expect((await PATCH(req("members/me", "PATCH", { gender: "FEMININO" }))).status).toBe(401);
    expect(svc.setMyGender).not.toHaveBeenCalled();
  });

  it.each([["HUNTER"], ["INGRESSANTE"], ["CN"]] as const)("200 for %s, on the caller's own member", async (role) => {
    as([role]);
    (svc.setMyGender as Mock).mockResolvedValue({ gender: "FEMININO" });
    const res = await PATCH(req("members/me", "PATCH", { gender: "FEMININO" }));
    expect(res.status).toBe(200);
    expect(svc.setMyGender).toHaveBeenCalledWith("m", "FEMININO");
  });

  it.each([
    [{ gender: "SEM_ARTIGO" }],
    [{ gender: "FEMININO", id: "outra" }],
    [{ gender: "FEMININO", displayName: "X" }],
    [{}],
  ])("400 for %j (only the gender, and only consultor/consultora)", async (body) => {
    as(["HUNTER"]);
    expect((await PATCH(req("members/me", "PATCH", body))).status).toBe(400);
    expect(svc.setMyGender).not.toHaveBeenCalled();
  });

  it("409 when the account has no member record", async () => {
    as([], true);
    (svc.setMyGender as Mock).mockRejectedValue(conflict("Sua conta não tem cadastro de pessoa"));
    expect((await PATCH(req("members/me", "PATCH", { gender: "MASCULINO" }))).status).toBe(409);
  });
});
