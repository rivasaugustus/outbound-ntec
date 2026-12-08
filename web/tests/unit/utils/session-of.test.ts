import { describe, it, expect, vi, beforeEach } from "vitest";

const getSession = vi.fn();
vi.mock("@/auth", () => ({ auth: { api: { getSession: (...a: unknown[]) => getSession(...a) } } }));

import { sessionOf } from "@/utils/api/server/getUserFromRequest";

const req = () => new Request("http://x/api/y", { headers: { cookie: "s=1" } });

describe("sessionOf: one session read per request", () => {
  beforeEach(() => getSession.mockReset());

  it("reads once for the same request and again for another request", async () => {
    getSession.mockResolvedValue({ user: { id: "u" }, access: { roles: [] } });
    const a = req();
    await Promise.all([sessionOf(a), sessionOf(a)]);
    await sessionOf(a);
    expect(getSession).toHaveBeenCalledTimes(1);
    await sessionOf(req());
    expect(getSession).toHaveBeenCalledTimes(2);
  });

  it("does not keep a failed read", async () => {
    getSession.mockRejectedValueOnce(new Error("db down")).mockResolvedValueOnce(null);
    const a = req();
    await expect(sessionOf(a)).rejects.toThrow("db down");
    await expect(sessionOf(a)).resolves.toBeNull();
    expect(getSession).toHaveBeenCalledTimes(2);
  });
});
