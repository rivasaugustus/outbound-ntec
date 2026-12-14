import { describe, it, vi, beforeEach, afterEach, expect, type MockInstance } from "vitest";
import { as, loggedOut, req } from "../../mocks/access";

import { POST } from "@/backend/api/client-errors/route";

const report = { source: "boundary", where: "envios:card", name: "TypeError", message: "x is undefined", stack: "at QueueCard", url: "https://app/envios" };

describe("/api/client-errors", () => {
  let log: MockInstance;
  beforeEach(() => { log = vi.spyOn(console, "error").mockImplementation(() => {}); });
  afterEach(() => log.mockRestore());

  it("401 logged out", async () => {
    loggedOut();
    expect((await POST(req("client-errors", "POST", report))).status).toBe(401);
    expect(log).not.toHaveBeenCalled();
  });

  it("logs one structured line with the caller's member", async () => {
    as(["HUNTER"]);
    const res = await POST(req("client-errors", "POST", report));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ logged: true });
    const line = JSON.parse(log.mock.calls[0][0] as string);
    expect(line).toMatchObject({ type: "client_error", memberId: "m", where: "envios:card", message: "x is undefined" });
  });

  it("400 on unknown fields, a bad source or a huge message", async () => {
    as(["HUNTER"]);
    expect((await POST(req("client-errors", "POST", { ...report, extra: 1 }))).status).toBe(400);
    expect((await POST(req("client-errors", "POST", { ...report, source: "x" }))).status).toBe(400);
    expect((await POST(req("client-errors", "POST", { ...report, message: "a".repeat(2001) }))).status).toBe(400);
    expect((await POST(req("client-errors", "POST", "{"))).status).toBe(400);
    expect(log).not.toHaveBeenCalled();
  });
});
