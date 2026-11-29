import { describe, it, vi, beforeEach, expect, Mock } from "vitest";
import { NextRequest } from "next/server";
import * as userService from "@/backend/services/users";
import { setCurrentAccess } from "../../mocks/auth";
import { returnParams } from "../../mocks/requests";
import type { Access } from "@/lib/auth/access";

vi.mock("@/backend/services/users", () => ({
  findUserById: vi.fn(),
  updateUser: vi.fn(),
  deleteUser: vi.fn(),
}));

import { GET, DELETE } from "@/backend/api/users/[id]/route";

const SELF = "11111111-1111-4111-8111-111111111111"; // id do usuário logado no mock
const OTHER = "6f1c2b8e-3a4d-4e5f-9a7b-1c2d3e4f5a6b";
const access = (roles: Access["roles"], isAdmin = false): Access => ({ memberId: "m", isAdmin, cycleId: "c", roles });
const req = (method = "GET") => new NextRequest(`http://localhost:3000/api/users/x`, { method });

describe("GET /api/users/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (userService.findUserById as Mock).mockResolvedValue({ id: OTHER });
  });

  it("401 quando deslogado (antes era público)", async () => {
    setCurrentAccess(null);
    const res = await GET(req(), returnParams({ id: OTHER }) as never);
    expect(res.status).toBe(401);
    expect(userService.findUserById).not.toHaveBeenCalled();
  });

  it("403 quando um hunter lê outra pessoa", async () => {
    setCurrentAccess(access(["HUNTER"]));
    const res = await GET(req(), returnParams({ id: OTHER }) as never);
    expect(res.status).toBe(403);
  });

  it("liderança lê qualquer pessoa", async () => {
    setCurrentAccess(access(["CN"]));
    const res = await GET(req(), returnParams({ id: OTHER }) as never);
    expect(res.status).toBe(200);
  });
});

describe("DELETE /api/users/[id]", () => {
  beforeEach(() => vi.clearAllMocks());

  it("403 quando um CN apaga outra pessoa (só GC ou admin)", async () => {
    setCurrentAccess(access(["CN", "LO"]));
    const res = await DELETE(req("DELETE"), returnParams({ id: OTHER }) as never);
    expect(res.status).toBe(403);
    expect(userService.deleteUser).not.toHaveBeenCalled();
  });

  it("GC apaga outra pessoa", async () => {
    setCurrentAccess(access(["GC"]));
    (userService.deleteUser as Mock).mockResolvedValue({ id: OTHER });
    const res = await DELETE(req("DELETE"), returnParams({ id: OTHER }) as never);
    expect(res.status).toBe(200);
  });

  it("qualquer pessoa logada apaga a própria conta", async () => {
    setCurrentAccess(access([]));
    (userService.deleteUser as Mock).mockResolvedValue({ id: SELF });
    const res = await DELETE(req("DELETE"), returnParams({ id: SELF }) as never);
    expect(res.status).toBe(200);
  });
});
