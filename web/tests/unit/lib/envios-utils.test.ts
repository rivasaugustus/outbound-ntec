import { describe, it, expect } from "vitest";
import { compose, dayNav, defaultTab, itemFlags, longDay, manualKey, missingLabel, replyOptions, resumeError, sentMessage, stepTabs, trackStates } from "@/frontend/(user-protected)/envios/_utils/envios";
import type { QueueItem, TrackStep } from "@/frontend/(user-protected)/envios/actions/envios";

const track: TrackStep[] = [
  { step: 1, label: "LinkedIn 1", state: "sent", late: false, sentOn: "2026-10-09" },
  { step: 2, label: "WhatsApp 1", state: "not_applicable", late: false, sentOn: null },
  { step: 3, label: "LinkedIn 2", state: "next", late: true, sentOn: null },
  { step: 4, label: "LinkedIn 3", state: "upcoming", late: false, sentOn: null },
];
const item = (o: Partial<QueueItem> = {}): QueueItem => ({
  approachId: "a1", round: 1, step: 3, label: "LinkedIn 2", channel: "LINKEDIN", plannedOn: "2026-10-12", late: true, track,
  contact: { id: "c", name: "Leticia Moraes", jobTitle: "Gerente", headline: "", phone: "11987651020", linkedinUrl: null, noWhatsapp: true, company: { id: "h", name: "Hospital", sector: "Saúde", subsector: null }, persona: null, personaConfirmed: false },
  message: { templateId: "t", code: "LI02", version: 1, body: "Oi [FIRST NAME], [CARGO]!\n\n[RAPPORT]\n\nPodemos falar na [DIA_SUGERIDO]?", values: { "[FIRST NAME]": "Leticia", "[CARGO]": "Gerente" }, manual: ["[DIA_SUGERIDO]"], missing: [] },
  ...o,
});

describe("envios utils", () => {
  it("track: sent / skip (not applicable) / late next / pending", () => {
    expect(trackStates(track).map((s) => s.state)).toEqual(["sent", "skip", "late", "pending"]);
  });
  it("tabs and the opening tab (late first)", () => {
    const steps = [{ step: 1, label: "LinkedIn 1", channel: "LINKEDIN" as const }, { step: 3, label: "LinkedIn 2", channel: "LINKEDIN" as const }];
    const tabs = stepTabs(steps, [item(), item({ approachId: "b", late: false })]);
    expect(tabs).toEqual([{ step: 1, label: "LinkedIn 1", channel: "LINKEDIN", count: 0, late: 0 }, { step: 3, label: "LinkedIn 2", channel: "LINKEDIN", count: 2, late: 1 }]);
    expect(defaultTab(tabs)).toBe(3);
    expect(defaultTab([{ step: 1, count: 0, late: 0 }])).toBe(1);
    expect(defaultTab([])).toBeNull();
  });
  it("compose: [DIA_SUGERIDO] blocks until filled; a legacy [RAPPORT] line drops; no template → null", () => {
    const c = compose(item());
    expect(c).toMatchObject({ manualMissing: ["[DIA_SUGERIDO]"], data: [], ready: false });
    const typed = compose(item(), { "[DIA_SUGERIDO]": "terça (16/12)" });
    expect(typed?.ready).toBe(true);
    expect(typed?.text).toBe("Oi Leticia, Gerente!\n\nPodemos falar na terça (16/12)?");
    expect(compose(item({ message: null }))).toBeNull();
    // server says the company is missing even when the text doesn't use it
    const noCo = compose(item({ message: { ...item().message!, body: "Oi [FIRST NAME]", missing: ["[EMPRESA]"] } }));
    expect(noCo).toMatchObject({ data: ["[EMPRESA]"], ready: false });
  });
  it("labels, keys, flags", () => {
    expect(missingLabel(["[NA_EMPRESA]", "[EMPRESA]", "[CARGO]", "[DOR_DO_SETOR]"])).toBe("a empresa, o cargo e a dor do setor");
    expect(missingLabel(["[DIA_SUGERIDO]"])).toBe("o dia sugerido");
    expect(manualKey(item())).toBe("a1:1:3");
    expect(itemFlags({ ...item().contact, company: null, jobTitle: " ", phone: null })).toEqual(["sem empresa", "sem cargo", "sem telefone"]);
  });
  it("reply options: before the first touch + sent steps; default the last sent", () => {
    expect(replyOptions(track)).toEqual({ options: [{ value: 0, label: "Antes do primeiro toque" }, { value: 1, label: "LinkedIn 1" }], initial: 1 });
    expect(replyOptions([]).initial).toBe(0);
  });
  it("days from the server's today", () => {
    expect(dayNav("2026-10-13", "2026-10-13")).toEqual({ prev: "2026-10-12", next: "2026-10-14", isToday: true, past: false });
    expect(dayNav("2026-10-13", "2026-10-12").past).toBe(true);
    expect(longDay("2026-11-27")).toBe("Sexta-feira, 27 de novembro");
  });
  it("retomar depois validation and the sent toast", () => {
    expect(resumeError("2026-10-12", "", "2026-10-13")).toMatch(/antes de hoje/);
    expect(resumeError("", "", "2026-10-13")).toMatch(/Escolha/);
    expect(resumeError("2026-10-20", "x".repeat(301), "2026-10-13")).toMatch(/300/);
    expect(resumeError("2026-10-13", "", "2026-10-13")).toBeNull();
    expect(sentMessage(item(), false)).toBe("LinkedIn 2 registrado para Leticia (cumprido atrasado). Os próximos toques andaram junto.");
    expect(sentMessage(item(), true)).toBe("LinkedIn 2 registrado para Leticia. Cadência concluída.");
  });
});
