import { describe, expect, it } from "vitest";
import { dealRow, hunterMember, isOutboundCard, mirrorConfig, needsCopy, stagesFromFlow, taskRow, type MirrorMember, type PdCard } from "@/lib/outbound/pipedrive-mirror";

// Ported from the old app (siteProspec-o src/lib/espelhoPipedrive.test.ts). Real API v2 shape (card
// 93638 of pipeline 6, custom fields as option ids). Config = the NTec seed.
const CFG = mirrorConfig({
  pipedrivePipelineId: 6, pipedriveLabelId: 34,
  pipedriveFieldKeys: { hunter: "H", entryChannel: "C", entryChannelOutboundOption: 28, companySize: "S", personJobTitle: "J" },
});
const CARD: PdCard = {
  id: 93638, title: "[S5 - joao.araujo] DV Manutenção", pipeline_id: 6, stage_id: 33, status: "open", value: 0, currency: "BRL", lost_reason: null,
  add_time: "2026-10-22T17:14:01Z", update_time: "2026-11-26T17:55:34Z", stage_change_time: "2026-11-12T19:37:51Z", won_time: null, lost_time: null,
  person_id: 67323, org_id: 20098, label_ids: [34], custom_fields: { C: 28, S: 183, H: 659 },
};
const OPTS = { hunter: new Map([[458, "Nenhum"], [659, "joao.araujo"]]), channel: new Map([[27, "Inbound"], [28, "Outbound"]]), size: new Map([[183, "1-10"], [187, "501-1,000"]]) };
const m = (o: Partial<MirrorMember>): MirrorMember => ({ id: "x", login: null, email: "x@p", aliases: [], displayName: "X", pipedriveHunterOptionId: null, ...o });
const MEMBERS = [m({ id: "joao", login: "joao.araujo", email: "joao.a@p" }), m({ id: "ana", displayName: "Ana Ribeiro", email: "ana@p", pipedriveHunterOptionId: 700 })];
const NOW = new Date("2026-11-26T18:00:00Z");

describe("which cards count", () => {
  it("outbound NTec = pipeline 6, NTec label and Canal de Entrada Outbound", () => {
    expect(isOutboundCard(CARD, CFG)).toBe(true);
    expect(isOutboundCard({ ...CARD, label_ids: [286] }, CFG)).toBe(false); // another unit in the same pipeline
    expect(isOutboundCard({ ...CARD, pipeline_id: 2 }, CFG)).toBe(false);
    expect(isOutboundCard({ ...CARD, custom_fields: { C: 27 } }, CFG)).toBe(false);
    expect(isOutboundCard({ ...CARD, custom_fields: { C: { id: 28, label: "Outbound" } } }, CFG)).toBe(true);
  });
  it("without the config, nothing is outbound", () => {
    expect(isOutboundCard(CARD, mirrorConfig(null))).toBe(false);
  });
  it("copied again only when the card changed", () => {
    expect(needsCopy(CARD, undefined)).toBe(true);
    expect(needsCopy(CARD, { updateTime: new Date("2026-11-26T17:55:34+00:00") })).toBe(false);
    expect(needsCopy(CARD, { updateTime: new Date("2026-11-20T10:00:00Z") })).toBe(true);
  });
});

describe("hunter → member", () => {
  it("option id saved on the member, then login, alias / name, e-mail prefix; Nenhum → null", () => {
    expect(hunterMember(700, "qualquer", MEMBERS)).toBe("ana");
    expect(hunterMember(659, "joao.araujo", MEMBERS)).toBe("joao");
    expect(hunterMember(1, "ana.ribeiro", MEMBERS)).toBe("ana");
    expect(hunterMember(1, "ana", MEMBERS)).toBe("ana");
    expect(hunterMember(458, "Nenhum", MEMBERS)).toBeNull();
    expect(hunterMember(null, null, MEMBERS)).toBeNull();
    expect(hunterMember(2, "desconhecido", MEMBERS)).toBeNull();
  });
});

describe("rows", () => {
  it("card: option labels, member, job title, dates", () => {
    expect(dealRow(CARD, CFG, OPTS, MEMBERS, "  Gerente de Manutenção ", NOW)).toMatchObject({
      dealId: 93638, stageId: 33, status: "OPEN", memberId: "joao", hunterOptionId: 659, hunterRaw: "joao.araujo", entryChannel: "Outbound", companySize: "1-10", jobTitle: "Gerente de Manutenção",
      labels: [34], isOutbound: true, addTime: new Date("2026-10-22T17:14:01Z"), updateTime: new Date("2026-11-26T17:55:34Z"), syncedAt: NOW,
    });
  });
  it("Hunter 'Nenhum', empty size and job title → null; unknown status → OPEN", () => {
    expect(dealRow({ ...CARD, status: "weird", custom_fields: { H: 458, S: null } }, CFG, OPTS, MEMBERS, "", NOW))
      .toMatchObject({ memberId: null, companySize: null, jobTitle: null, entryChannel: null, status: "OPEN", isOutbound: false });
  });
  it("task: date, done and the card's member; deleted left out", () => {
    const t = { id: 7, subject: "AT - 16h30 @joao", type: "meeting", due_date: "2026-11-12", done: true, marked_as_done_time: "2026-11-12 19:00:00", add_time: "2026-11-05 10:00:00" };
    expect(taskRow(t, 93638, "joao")).toEqual({
      activityId: 7, dealId: 93638, memberId: "joao", subject: "AT - 16h30 @joao", type: "meeting", dueDate: new Date("2026-11-12T00:00:00Z"),
      done: true, markedAsDoneTime: new Date("2026-11-12T19:00:00Z"), addTime: new Date("2026-11-05T10:00:00Z"),
    });
    expect(taskRow({ ...t, is_deleted: true }, 93638, null)).toBeNull();
  });
});

describe("stage history", () => {
  const change = (from: number, to: number, when: string) => ({ object: "dealChange", data: { field_key: "stage_id", old_value: String(from), new_value: String(to), log_time: when } });
  const D = (s: string) => new Date(s);
  it("passes from creation, in the order of the changes", () => {
    const flow = [change(31, 33, "2026-11-12 19:37:51"), { object: "activity", timestamp: "2026-11-10 10:00:00" }, change(108, 31, "2026-11-05 14:00:00"),
      { object: "dealChange", data: { field_key: "value", old_value: "0", new_value: "100" } }];
    expect(stagesFromFlow(CARD, flow)).toEqual([
      { stageId: 108, enteredAt: D("2026-10-22T17:14:01Z"), leftAt: D("2026-11-05T14:00:00Z") },
      { stageId: 31, enteredAt: D("2026-11-05T14:00:00Z"), leftAt: D("2026-11-12T19:37:51Z") },
      { stageId: 33, enteredAt: D("2026-11-12T19:37:51Z"), leftAt: null },
    ]);
  });
  it("no changes: only the current stage since creation", () => {
    expect(stagesFromFlow(CARD, [])).toEqual([{ stageId: 33, enteredAt: D("2026-10-22T17:14:01Z"), leftAt: null }]);
  });
  it("forth and back keeps every pass", () => {
    const back = stagesFromFlow(CARD, [change(31, 33, "2026-11-12 19:37:51"), change(33, 31, "2026-11-13 10:00:00")]);
    expect(back.map((s) => s.stageId)).toEqual([31, 33, 31]);
  });
});
