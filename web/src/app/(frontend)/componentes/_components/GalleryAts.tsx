'use client';

import { useState } from "react";
import { KpiStrip, Panel } from "@/components/app/ui";
import { AtDrawer, AtsTable } from "@/frontend/(user-protected)/ats/_components";
import type { AtDetail, AtItem } from "@/frontend/(user-protected)/ats/actions/ats";
import { stripOf } from "@/frontend/(user-protected)/ats/_utils/ats";

// ATs screen (B5a) with sample data: a moved AT (with its Pipedrive history) and one in the reconciliation queue.
const at = (id: string, o: Partial<AtItem>): AtItem => ({
  id, type: "DIAGNOSTICO", status: "SCHEDULED", bookedAt: "2026-11-18T17:19:00.000Z", scheduledOriginal: "2026-11-25T18:00:00.000Z", scheduledCurrent: "2026-11-25T18:00:00.000Z",
  origin: "SKILL", prospectNameRaw: id, companyNameRaw: null, hunterRaw: null, cnRaw: null, channelRaw: "WhatsApp", approachId: "ap", pipedriveDealId: 94413, pipedriveStageId: 108,
  stageName: "AT Diag. Agendada", hunter: { id: "ana", displayName: "Ana Ribeiro" }, cn: { id: "hel", displayName: "Helena Costa" }, contact: null, reschedules: 0, inQueue: false, externalSource: null, ...o,
});
const items: AtItem[] = [
  at("Lucas Ferreira", { companyNameRaw: "TransVale Logística", status: "DONE", scheduledOriginal: "2026-11-20T18:00:00.000Z", scheduledCurrent: "2026-11-25T18:00:00.000Z", reschedules: 1, pipedriveStageId: 31, stageName: "AT Diag. Realizada" }),
  at("Pedro Antunes", { companyNameRaw: "Mercado Central", approachId: null, inQueue: true, hunter: null, hunterRaw: "carla.m", cn: null, cnRaw: "helena.c" }),
  at("Marina Coelho", { companyNameRaw: "Hospital Santa Aurora", status: "NO_SHOW", scheduledCurrent: "2026-11-24T12:00:00.000Z", approachId: null, externalSource: "REFERRAL" }),
];
const detail: AtDetail = {
  ...items[0], jobTitleRaw: "CEO", pipedriveActivities: [{ kind: "at", activityId: 160626 }],
  events: [
    { id: "1", type: "BOOKED", occurredAt: "2026-11-18T17:19:00.000Z", previousScheduledFor: null, newScheduledFor: "2026-11-20T18:00:00.000Z", reason: null, author: null, origin: "SKILL", pipedriveStageId: null, stageName: null },
    { id: "2", type: "RESCHEDULED", occurredAt: "2026-11-19T12:00:00.000Z", previousScheduledFor: "2026-11-20T18:00:00.000Z", newScheduledFor: "2026-11-25T18:00:00.000Z", reason: "Remarcada no Pipedrive", author: null, origin: "PIPEDRIVE_WEBHOOK", pipedriveStageId: null, stageName: null },
    { id: "3", type: "PIPEDRIVE_STAGE", occurredAt: "2026-11-25T20:00:00.000Z", previousScheduledFor: null, newScheduledFor: null, reason: null, author: null, origin: "PIPEDRIVE_SYNC", pipedriveStageId: 31, stageName: "AT Diag. Realizada" },
    { id: "4", type: "DONE", occurredAt: "2026-11-25T20:00:00.000Z", previousScheduledFor: null, newScheduledFor: null, reason: null, author: null, origin: "PIPEDRIVE_SYNC", pipedriveStageId: null, stageName: null },
  ],
};

export function GalleryAts() {
  const [open, setOpen] = useState(false);
  return (
    <Panel title="ATs" description="Faixa de números, tabela (era dd/mm, etapa, fila de conciliação) e o detalhe com o histórico vindo do Pipedrive.">
      <div className="flex flex-col gap-3.5">
        <KpiStrip items={stripOf({ booked: 3, done: 1, noShow: 1, canceled: 0, rescheduled: 1, inQueue: 1 })} />
        <AtsTable items={items} showHunter onOpen={(a) => a.id === "Lucas Ferreira" && setOpen(true)} />
      </div>
      {open && <AtDrawer at={detail} onRetry={() => undefined} onClose={() => setOpen(false)} leader />}
    </Panel>
  );
}
