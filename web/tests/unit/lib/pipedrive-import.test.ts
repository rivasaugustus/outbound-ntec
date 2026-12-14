import { describe, expect, it } from "vitest";
import { atFromCard, cnMember, importableCard, subjectLogin, titleParts, warmUpTasks } from "@/lib/outbound/pipedrive-import";
import { mirrorConfig, type MirrorMember, type PdCard } from "@/lib/outbound/pipedrive-mirror";
import type { PdActivity } from "@/lib/outbound/pipedrive";

const cfg = mirrorConfig({ pipedrivePipelineId: 6, pipedriveLabelId: 34, pipedriveFieldKeys: { hunter: "H", entryChannel: "C", entryChannelOutboundOption: 28 } });
const card = (o: Partial<PdCard> = {}): PdCard => ({
  id: 95001, title: "Acme Logística - Maria Souza", pipeline_id: 6, stage_id: 108, status: "open", add_time: "2026-12-15T13:20:00Z",
  person_id: 11, org_id: 22, label_ids: [34], custom_fields: { C: 28, H: 659 }, ...o,
});
const task = (o: Partial<PdActivity> = {}): PdActivity => ({ id: 1, subject: "AT - 10h30 @joao.silva", due_date: "2026-12-18", done: false, add_time: "2026-12-15T13:21:00Z", ...o });
const members: MirrorMember[] = [
  { id: "joao", login: "joao.silva", email: "joao.silva@polijunior.com.br", aliases: [], displayName: "João Silva", pipedriveHunterOptionId: null },
  { id: "bia", login: "bia.costa", email: "bia.costa@polijunior.com.br", aliases: [], displayName: "Bia Costa", pipedriveHunterOptionId: 700 },
];
const options = new Map([[659, "joao.silva"], [660, "Nenhum"]]);
const SINCE = new Date("2026-12-14T15:00:00Z");

describe("titleParts", () => {
  it("splits '{Empresa} - {Prospect}' at the last ' - '", () => {
    expect(titleParts("Acme - Logística - Maria Souza")).toEqual({ company: "Acme - Logística", prospect: "Maria Souza" });
  });
  it("no separator: the whole title for both (reconciliation decides)", () => {
    expect(titleParts(" Acme ")).toEqual({ company: "Acme", prospect: "Acme" });
    expect(titleParts(null)).toEqual({ company: "", prospect: "" });
  });
});

describe("importableCard", () => {
  it("outbound, created on or after the cutoff, without an AT", () => {
    expect(importableCard(card(), cfg, SINCE, false)).toBe(true);
    expect(importableCard(card({ add_time: "2026-12-14T15:00:00Z" }), cfg, SINCE, false)).toBe(true);
  });
  it("old card, card that has an AT, non-outbound card, import off", () => {
    expect(importableCard(card({ add_time: "2026-12-14T14:59:59Z" }), cfg, SINCE, false)).toBe(false);
    expect(importableCard(card(), cfg, SINCE, true)).toBe(false);
    expect(importableCard(card({ label_ids: [286] }), cfg, SINCE, false)).toBe(false);
    expect(importableCard(card({ custom_fields: { C: 27 } }), cfg, SINCE, false)).toBe(false);
    expect(importableCard(card(), cfg, null, false)).toBe(false);
    expect(importableCard(card({ add_time: null }), cfg, SINCE, false)).toBe(false);
  });
});

describe("warmUpTasks and subjectLogin", () => {
  it("newest TP1/TP3/TP4 by kind, the channel they name, deleted ones out", () => {
    const acts = [
      task({ id: 2, subject: "LinkedIn - TP1", add_time: "2026-12-15T13:21:00Z" }),
      task({ id: 3, subject: "LinkedIn - TP3", add_time: "2026-12-15T13:21:00Z" }),
      task({ id: 4, subject: "LinkedIn - TP4 sala 9h57", add_time: "2026-12-15T13:21:00Z" }),
      task({ id: 5, subject: "LinkedIn - TP4 sala 10h", add_time: "2026-12-16T10:00:00Z" }),
      task({ id: 6, subject: "LinkedIn - TP3", is_deleted: true, add_time: "2026-12-17T10:00:00Z" }),
    ];
    expect(warmUpTasks(acts)).toEqual({ channel: "LinkedIn", tasks: [{ kind: "tp1", activityId: 2 }, { kind: "tp3", activityId: 3 }, { kind: "tp4", activityId: 5 }] });
    expect(warmUpTasks([task()])).toEqual({ channel: null, tasks: [] });
  });
  it("login after @", () => {
    expect(subjectLogin("AT - 10h @joao.silva")).toBe("joao.silva");
    expect(subjectLogin("AT - 10h")).toBeNull();
  });
});

describe("atFromCard", () => {
  it("builds the AT: time from the task subject (Brasília), hunter from the card field, tasks and channel", () => {
    const r = atFromCard(card(), [task(), task({ id: 2, subject: "WhatsApp - TP1" })], cfg, options, members);
    expect(r).toEqual({
      at: {
        bookedAt: new Date("2026-12-15T13:20:00Z"), scheduled: new Date("2026-12-18T13:30:00Z"), hunterId: "joao", hunterRaw: "joao.silva", cnId: null, cnRaw: null,
        company: "Acme Logística", prospect: "Maria Souza", channel: "WhatsApp", personId: 11, orgId: 22, stageId: 108,
        tasks: [{ kind: "at", activityId: 1 }, { kind: "tp1", activityId: 2 }],
      },
    });
  });
  it("hunter by the option id saved on the member", () => {
    const r = atFromCard(card({ custom_fields: { C: 28, H: 700 } }), [task({ subject: "AT - 9h" })], cfg, options, members);
    expect("at" in r && [r.at.hunterId, r.at.hunterRaw]).toEqual(["bia", null]);
  });
  it("Hunter field 'Nenhum' or unknown: the @login of the AT task; neither → null (reconciliation queue)", () => {
    const viaSubject = atFromCard(card({ custom_fields: { C: 28, H: 660 } }), [task()], cfg, options, members);
    expect("at" in viaSubject && [viaSubject.at.hunterId, viaSubject.at.hunterRaw]).toEqual(["joao", "joao.silva"]);
    const none = atFromCard(card({ custom_fields: { C: 28 } }), [task({ subject: "AT - 9h @ninguem" })], cfg, options, members);
    expect("at" in none && [none.at.hunterId, none.at.hunterRaw]).toEqual([null, "ninguem"]);
  });
  it("waits while the card has no 'AT - …' task with a date", () => {
    expect(atFromCard(card(), [], cfg, options, members)).toEqual({ wait: "sem task da AT com data" });
    expect(atFromCard(card(), [task({ due_date: null })], cfg, options, members)).toEqual({ wait: "sem task da AT com data" });
    expect(atFromCard(card(), [task({ subject: "LinkedIn - TP1" })], cfg, options, members)).toEqual({ wait: "sem task da AT com data" });
  });
});

describe("cnMember (CN = card owner)", () => {
  const owners = new Map([[501, { name: "Sophia Lima", email: "Sophia.Lima@polijunior.com.br" }], [502, { name: "Fora", email: "fora@x.com" }]]);
  const ms: MirrorMember[] = [
    ...members,
    { id: "sophia", login: "sophia.lima", email: "sophia.lima@polijunior.com.br", aliases: [], displayName: "Sophia", pipedriveHunterOptionId: null },
    { id: "pedro", login: "pedro", email: "pedro@polijunior.com.br", aliases: [], displayName: "Pedro", pipedriveHunterOptionId: null, pipedriveUserId: 503 },
  ];
  it("by the Pipedrive user id saved on the member, else by the owner's e-mail (any case)", () => {
    expect(cnMember(503, owners, ms)).toEqual({ cnId: "pedro", cnRaw: "#503" });
    expect(cnMember(501, owners, ms)).toEqual({ cnId: "sophia", cnRaw: "Sophia Lima" });
  });
  it("owner without a member keeps the name; no owner → nothing", () => {
    expect(cnMember(502, owners, ms)).toEqual({ cnId: null, cnRaw: "Fora" });
    expect(cnMember(null, owners, ms)).toEqual({ cnId: null, cnRaw: null });
  });
  it("atFromCard takes the CN from the card's owner", () => {
    const r = atFromCard(card({ owner_id: 501 }), [task()], cfg, options, ms, "America/Sao_Paulo", owners);
    expect("at" in r && [r.at.cnId, r.at.cnRaw]).toEqual(["sophia", "Sophia Lima"]);
  });
});
