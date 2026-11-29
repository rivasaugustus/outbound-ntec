import { describe, it, vi, beforeEach, expect, Mock } from "vitest";
import { NextRequest, NextResponse } from "next/server";
import * as userService from "@/backend/services/users";
import { blockForbiddenRequests } from "@/utils/api/server";

vi.mock("@/backend/services/users", () => ({
  getAllUsers: vi.fn(),
}));

vi.mock("@/utils/api/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/utils/api/server")>()),
  blockForbiddenRequests: vi.fn(),
}));

import { GET } from "@/backend/api/users/route";

const request = () => new NextRequest("http://localhost:3000/api/users");

describe("GET /api/users", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("only allows leadership roles (CN, LO, GC)", async () => {
    (blockForbiddenRequests as Mock).mockResolvedValue(null);
    (userService.getAllUsers as Mock).mockResolvedValue([]);

    await GET(request());
    expect(blockForbiddenRequests).toHaveBeenCalledWith(expect.anything(), ["CN", "LO", "GC"]);
  });

  it("returns the guard response when forbidden", async () => {
    (blockForbiddenRequests as Mock).mockResolvedValue(
      NextResponse.json({ error: "Acesso negado" }, { status: 403 })
    );

    const response = await GET(request());
    expect(response.status).toBe(403);
    expect(userService.getAllUsers).not.toHaveBeenCalled();
  });

  it("returns the user list for admins", async () => {
    (blockForbiddenRequests as Mock).mockResolvedValue(null);
    (userService.getAllUsers as Mock).mockResolvedValue([{ id: "1", name: "A" }]);

    const response = await GET(request());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([{ id: "1", name: "A" }]);
  });
});
