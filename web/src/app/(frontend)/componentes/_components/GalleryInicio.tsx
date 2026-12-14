'use client';

import { useState } from "react";
import { CnHomeView, GcHomeView, HunterHomeView, LoHomeView, type CnHomeData, type HunterHomeData, type LoHomeData, type Which } from "@/frontend/(user-protected)/inicio/_components";
import type { HomeData } from "@/frontend/(user-protected)/inicio/actions/inicio";
import type { AtItem } from "@/frontend/(user-protected)/ats/actions/ats";
import type { QueueItem } from "@/frontend/(user-protected)/envios/actions/envios";
import type { Person } from "@/frontend/(user-protected)/pessoas/actions/people";
import { SAMPLE_PANEL } from "./GalleryPainel";
import { SAMPLE_EVOLUTION } from "./GalleryEvolucao";

// Início per role (B6c) with sample data: Wednesday 09/12 of S05 (target 12, 9 booked).
const week = { id: "w5", number: 5, startsOn: "2026-12-07", endsOn: "2026-12-11", atTarget: 12, companyTarget: 10, businessDaysLeft: 3 };
const leadership: NonNullable<HomeData["leadership"]> = {
  hunters: 6, companies: 51, companiesPerHunter: 8.5, lateTouches: 18, atsWithoutCard: 1, meetings: { past: 4, done: 2, noShows: 1 }, reconciliation: 1,
  nextWeek: { id: "w6", number: 6, startsOn: "2026-12-14", endsOn: "2026-12-18", atTarget: null, companyTarget: 10, allocated: 4, toAllocate: 6 },
};
const home = { today: "2026-12-09", week, team: { ats: 9, missing: 3 }, me: { ats: 2, companies: 8, lateToday: 1, resumptionsDue: 1, sector: "Saúde", companyTarget: 10 }, leadership };

const contact = (name: string, company: string) => ({ id: name, name, jobTitle: "Gerente de Operações", headline: "", phone: null, linkedinUrl: null, noWhatsapp: false, company: { id: company, name: company, sector: "Saúde", subsector: null }, persona: null, personaConfirmed: false });
const qi = (name: string, late: boolean): QueueItem => ({ approachId: name, round: 1, step: 2, label: "WhatsApp 1", channel: "WHATSAPP", plannedOn: late ? "2026-12-07" : "2026-12-09", late, track: [], contact: contact(name, "Hospital Santa Aurora") });
export const SAMPLE_HUNTER_HOME: HunterHomeData = {
  home: home as HunterHomeData["home"], ingressante: false,
  queue: { mode: "today", date: "2026-12-09", today: "2026-12-09", steps: [], withMissingData: 0, progress: { done: 3, pending: 2, late: 1, total: 6 }, doneToday: [], items: [qi("Carla Nunes", true), qi("Davi Souza", false), qi("Eva Lima", false)] },
  resumptions: [{ id: "r1", resumeOn: "2026-12-09", reason: "Pediu para falar depois do fechamento do mês", scheduledAt: "", lateDays: 0, approachId: "x", round: 1, finished: true, lastTouch: null, contact: contact("Bruno Prado", "Clínica Vida") }],
  conversations: {
    today: "2026-12-09", lateFollowUps: 1,
    items: [{ approachId: "y", round: 1, response: null, openFollowUps: 1, nextFollowUp: { id: "f", approachId: "y", title: "Mandar o case de logística", dueOn: "2026-12-08", doneAt: null, createdAt: "", late: true }, contact: contact("Rita Gomes", "TransVale") }],
    booked: [{ approachId: "z", name: "Lucas Ferreira", company: "Perplan", at: { id: "at1", status: "SCHEDULED", scheduledCurrent: "2026-12-10T18:00:00.000Z" } }],
  },
};

const at = (id: string, when: string, o: Partial<AtItem> = {}): AtItem => ({
  id, type: "DIAGNOSTICO", status: "SCHEDULED", bookedAt: "2026-12-01T12:00:00.000Z", scheduledOriginal: when, scheduledCurrent: when, origin: "SKILL",
  prospectNameRaw: id, companyNameRaw: null, hunterRaw: null, cnRaw: null, channelRaw: null, approachId: "ap", pipedriveDealId: 9, pipedriveStageId: 108, stageName: "AT Diag. Agendada",
  hunter: { id: "ana", displayName: "Ana Ribeiro" }, cn: { id: "hel", displayName: "Helena Costa" }, contact: null, reschedules: 0, inQueue: false, externalSource: null, ...o,
});
const agenda = [
  at("Marina Coelho", "2026-12-08T12:00:00.000Z", { companyNameRaw: "Metalúrgica Tanaka", status: "NO_SHOW" }),
  at("Lucas Ferreira", "2026-12-09T13:00:00.000Z", { companyNameRaw: "TransVale", status: "DONE", stageName: "AT Diag. Realizada" }),
  at("Pedro Antunes", "2026-12-10T17:00:00.000Z", { companyNameRaw: "Faria Alimentos", pipedriveDealId: null }),
  at("Sônia Reis", "2026-12-11T14:00:00.000Z", { companyNameRaw: "Supermercados Ideal", scheduledOriginal: "2026-12-07T14:00:00.000Z", reschedules: 1 }),
];
const cn = (): CnHomeData => ({ home: home as CnHomeData["home"], agenda: { items: agenda, monday: "2026-12-07" }, thisWeek: agenda, weeks: SAMPLE_EVOLUTION.weeks, now: "2026-12-09T17:00:00.000Z" });
export const SAMPLE_LO_HOME: LoHomeData = { home: home as LoHomeData["home"], weeks: SAMPLE_EVOLUTION.weeks, hunters: SAMPLE_PANEL.hunters };

const person = (id: string, displayName: string, o: Partial<Person> = {}): Person => ({ id, email: `${id}@polijunior.com.br`, displayName, messageName: null, login: id, pipedriveUserId: null, pipedriveHunterOptionId: null, isAdmin: false, active: true, roles: ["HUNTER"], hasLoggedIn: true, lastSeenAt: null, ...o });
const people = [person("ana", "Ana Ribeiro"), person("gab", "Gabriel Lima", { roles: ["CN", "LO"] }), person("raf", "Rafaela Pinto", { roles: [] }), person("igor", "Igor Mendes", { roles: ["GC"], hasLoggedIn: false })];

export function GalleryInicio() {
  const [which, setWhich] = useState<Which>("this");
  return (
    <section aria-label="Início" className="flex flex-col gap-3">
      <h2>Início</h2>
      <h3>Hunter</h3>
      <HunterHomeView {...SAMPLE_HUNTER_HOME} />
      <h3>CN</h3>
      <CnHomeView data={cn()} which={which} onWhich={setWhich} />
      <h3>LO</h3>
      <LoHomeView data={SAMPLE_LO_HOME} />
      <h3>GC</h3>
      <GcHomeView members={people} cycleCode="26.2" />
    </section>
  );
}
