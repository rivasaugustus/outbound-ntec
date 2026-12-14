import { describe, it, expect } from "vitest";
import { agendaCounts, agendaDays, attentionItems, currentOf, homeRoles, hunterStatus, peopleSummary, prepareChecklist, slots, sparkPoints, teamRows, whenOf } from "@/frontend/(user-protected)/inicio/_utils/inicio";
import type { AtItem } from "@/frontend/(user-protected)/ats/actions/ats";
import type { Person } from "@/frontend/(user-protected)/pessoas/actions/people";

const at = (o: Partial<AtItem>): AtItem => ({
  id: "a", type: "DIAGNOSTICO", status: "SCHEDULED", bookedAt: "2026-12-01T12:00:00Z", scheduledOriginal: "2026-12-09T17:00:00Z", scheduledCurrent: "2026-12-09T17:00:00Z",
  origin: "SKILL", prospectNameRaw: "Lucas", companyNameRaw: "Perplan", hunterRaw: null, cnRaw: null, channelRaw: null, approachId: "ap", pipedriveDealId: 1, pipedriveStageId: null,
  stageName: null, hunter: { id: "h", displayName: "Carla Souza" }, cn: null, contact: null, reschedules: 0, inQueue: false, externalSource: null, ...o,
});

describe("homeRoles", () => {
  it("main role first: LO > CN > GC > Hunter; ingressante opens the hunter home; admin without roles → LO", () => {
    expect(homeRoles(["HUNTER", "CN", "LO"], false)).toEqual(["LO", "CN", "HUNTER"]);
    expect(homeRoles(["INGRESSANTE"], false)).toEqual(["HUNTER"]);
    expect(homeRoles(["GC"], false)).toEqual(["GC"]);
    expect(homeRoles([], true)).toEqual(["LO"]);
    expect(homeRoles([], false)).toEqual([]);
  });
});

describe("slots", () => {
  it("mine, team, free up to the target; over the target grows; no target → none", () => {
    expect(slots(2, 3, 5)).toEqual(["mine", "mine", "team", "free", "free"]);
    expect(slots(1, 6, 5)).toHaveLength(6);
    expect(slots(1, 1, null)).toEqual([]);
  });
});

describe("CN agenda", () => {
  it("São Paulo days Mon–Fri, weekend only with a meeting; today marked", () => {
    const items = [at({ scheduledCurrent: "2026-12-10T01:30:00Z" }), at({ scheduledCurrent: "2026-12-12T13:00:00Z" })]; // Wed 22:30 SP; Sat
    const d = agendaDays(items, "2026-12-07", "2026-12-09");
    expect(d.map((x) => x.dow)).toEqual(["seg", "ter", "qua", "qui", "sex", "sáb"]);
    expect(d[2]).toMatchObject({ day: "09", today: true, items: [0] });
    expect(d[5].items).toEqual([1]);
    expect(whenOf("2026-12-10T01:30:00Z")).toBe("09/12 22:30");
  });
  it("needs you: no-shows, without card (not canceled), queue, moved", () => {
    const items = [
      at({ id: "1", status: "NO_SHOW", companyNameRaw: "Tanaka" }),
      at({ id: "2", pipedriveDealId: null, companyNameRaw: "Faria" }), at({ id: "3", pipedriveDealId: null, status: "CANCELED" }),
      at({ id: "4", reschedules: 1, scheduledOriginal: "2026-12-08T14:00:00Z", scheduledCurrent: "2026-12-11T14:00:00Z", companyNameRaw: "Ideal" }),
    ];
    const t = attentionItems(items, 2);
    expect(t.map((x) => [x.icon, x.urgent])).toEqual([["noShow", true], ["noCard", true], ["queue", false], ["moved", false]]);
    expect(t[0].text).toBe("Combine a remarcação com Carla.");
    expect(t[1]).toMatchObject({ title: "1 AT sem card no Pipedrive", text: "Faria." });
    expect(t[3].text).toBe("Era 08/12, agora 11/12 às 11:00.");
    expect(attentionItems([], 0)).toEqual([]);
  });
});

describe("CN numbers from the agenda", () => {
  it("no card (not canceled), no-shows, past and done; Evolução week only when it is this one", () => {
    const items = [at({ status: "DONE" }), at({ status: "NO_SHOW", pipedriveDealId: null }), at({ status: "CANCELED", pipedriveDealId: null }), at({ scheduledCurrent: "2026-12-11T17:00:00Z", pipedriveDealId: null })];
    expect(agendaCounts(items, "2026-12-10T12:00:00Z")).toEqual({ noCard: 2, noShows: 1, past: 2, done: 1 });
    expect(currentOf([{ weekId: "w1" }, { weekId: "w2" }], "w2")).toEqual({ weekId: "w2" });
    expect(currentOf([{ weekId: "w1" }], "w2")).toBeNull();
  });
});

describe("LO", () => {
  it("hunter status: ok / near (≥ 70% and < 5 late) / low; without company target only late touches", () => {
    const h = (companies: number, lateToday: number, prospects = true) => hunterStatus({ companies, lateToday, prospects }, 10);
    expect([h(10, 0), h(10, 1), h(7, 4), h(6, 0), h(9, 5)]).toEqual(["ok", "near", "near", "low", "low"]);
    expect([h(0, 0, false), h(0, 3, false), h(0, 6, false)]).toEqual(["ok", "near", "low"]);
  });
  it("team rows: low first, then more late, then name", () => {
    const rows = teamRows([{ name: "B", companies: 10, lateToday: 0, prospects: true }, { name: "A", companies: 2, lateToday: 1, prospects: true }, { name: "C", companies: 2, lateToday: 3, prospects: true }], 10);
    expect(rows.map((r) => r.name)).toEqual(["C", "A", "B"]);
  });
  it("prepare next week: create it, targets, allocations, queue", () => {
    expect(prepareChecklist(null, 8, 0)).toMatchObject({ title: "Preparar S09", items: [{ key: "week", done: false }, { key: "queue", done: true }] });
    const c = prepareChecklist({ id: "w", number: 9, startsOn: "", endsOn: "", atTarget: null, companyTarget: 10, allocated: 4, toAllocate: 6 }, 8, 1);
    expect(c.items.map((i) => [i.key, i.done])).toEqual([["targets", false], ["alloc", false], ["queue", false]]);
    expect(c.items[0].text).toBe("Falta: ATs da equipe.");
    expect(c.items[1].title).toBe("Alocar 2 hunters em S09");
    expect(c.items[2].title).toBe("Conciliar 1 AT");
  });
  it("sparkline points skip nulls; fewer than 2 values → null; goal line", () => {
    expect(sparkPoints([5])).toBeNull();
    const s = sparkPoints([0, null, 10], 96, 32, 10)!;
    expect(s.pts).toEqual([[2, 30], [94, 2]]);
    expect(s.goalY).toBe(2);
  });
});

describe("GC", () => {
  it("roles, waiting (logged in, no role), not logged in; inactive left out", () => {
    const p = (id: string, o: Partial<Person>): Person => ({ id, email: `${id}@x`, displayName: id, messageName: null, login: null, pipedriveUserId: null, pipedriveHunterOptionId: null, isAdmin: false, active: true, roles: [], hasLoggedIn: true, lastSeenAt: null, ...o });
    const s = peopleSummary([p("a", { roles: ["HUNTER", "CN"] }), p("b", {}), p("c", { roles: ["GC"], hasLoggedIn: false }), p("d", { active: false })]);
    expect(s.active).toBe(3);
    expect(s.waiting.map((x) => x.id)).toEqual(["b"]);
    expect(s.notLoggedIn.map((x) => x.id)).toEqual(["c"]);
    expect(s.byRole.find((r) => r.role === "HUNTER")!.people).toHaveLength(1);
  });
});
