import { describe, it, vi, beforeEach, expect, Mock } from "vitest";
import * as svc from "@/backend/services/contacts";
import { as, ctx, ID, loggedOut, req } from "../../mocks/access";

vi.mock("@/backend/services/contacts", () => ({
  listContacts: vi.fn(), listContactIds: vi.fn(), getContactDetail: vi.fn(), updateContact: vi.fn(), discardContacts: vi.fn(), restoreContacts: vi.fn(), startCadence: vi.fn(),
}));

import { GET as list } from "@/backend/api/contacts/route";
import { GET as ids } from "@/backend/api/contacts/ids/route";
import { GET as detail, PATCH } from "@/backend/api/contacts/[id]/route";
import { POST as discard } from "@/backend/api/contacts/discard/route";
import { POST as restore } from "@/backend/api/contacts/restore/route";
import { POST as start } from "@/backend/api/contacts/start-cadence/route";

beforeEach(() => vi.clearAllMocks());
const hunter = { memberId: "m", cycleId: "c", leader: false };

describe("/api/contacts", () => {
  it("list: 401 logged out; parses filters with defaults; passes the actor", async () => {
    loggedOut();
    expect((await list(req("contacts"))).status).toBe(401);
    as(["HUNTER"]);
    (svc.listContacts as Mock).mockResolvedValue({ items: [] });
    expect((await list(req("contacts?status=IN_CADENCE&pending=phone&q=ana"))).status).toBe(200);
    expect(svc.listContacts).toHaveBeenCalledWith({ status: "IN_CADENCE", pending: "phone", q: "ana", page: 1, pageSize: 50 }, hunter);
  });

  it("list: leadership flag for CN; 400 on a bad status or page size", async () => {
    as(["CN"]);
    (svc.listContacts as Mock).mockResolvedValue({ items: [] });
    await list(req("contacts"));
    expect(svc.listContacts).toHaveBeenLastCalledWith(expect.anything(), { ...hunter, leader: true });
    expect((await list(req("contacts?status=FOO"))).status).toBe(400);
    expect((await list(req("contacts?pageSize=999"))).status).toBe(400);
  });

  it("ids, detail, edit", async () => {
    as(["HUNTER"]);
    (svc.listContactIds as Mock).mockResolvedValue([ID]);
    expect(await (await ids(req("contacts/ids?status=WAITING"))).json()).toEqual([ID]);
    (svc.getContactDetail as Mock).mockResolvedValue({ id: ID });
    expect((await detail(req("x"), ctx({ id: ID }))).status).toBe(200);
    expect((await detail(req("x"), ctx({ id: "x" }))).status).toBe(400);
    (svc.updateContact as Mock).mockResolvedValue({});
    expect((await PATCH(req("x", "PATCH", { phone: "(11) 98765-1020", personaId: null }), ctx({ id: ID }))).status).toBe(200);
    expect(svc.updateContact).toHaveBeenCalledWith(ID, { phone: "(11) 98765-1020", personaId: null }, hunter);
    expect((await PATCH(req("x", "PATCH", { email: "x" }), ctx({ id: ID }))).status).toBe(400);
  });

  it("discard / restore take approach ids", async () => {
    as(["HUNTER"]);
    (svc.discardContacts as Mock).mockResolvedValue({ discarded: [ID], skipped: 0 });
    (svc.restoreContacts as Mock).mockResolvedValue({ restored: 1 });
    expect((await discard(req("x", "POST", { approachIds: [ID] }))).status).toBe(200);
    expect((await restore(req("x", "POST", { approachIds: [ID] }))).status).toBe(200);
    expect((await discard(req("x", "POST", { approachIds: [] }))).status).toBe(400);
  });

  it("start-cadence takes approach ids and passes the actor", async () => {
    as(["HUNTER"]);
    (svc.startCadence as Mock).mockResolvedValue({ started: 1, noCompany: 0, blocked: 0, skipped: 0 });
    const res = await start(req("x", "POST", { approachIds: [ID] }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ started: 1, noCompany: 0, blocked: 0, skipped: 0 });
    expect(svc.startCadence).toHaveBeenCalledWith([ID], expect.objectContaining({ leader: false }));
    expect((await start(req("x", "POST", { approachIds: [] }))).status).toBe(400);
  });
});
