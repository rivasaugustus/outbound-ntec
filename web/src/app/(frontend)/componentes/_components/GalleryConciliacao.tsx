'use client';

import { useState } from "react";
import toast from "react-hot-toast";
import { ConfirmDialog, Panel } from "@/components/app/ui";
import { ReconcileCard, type ReconcileHandlers } from "@/frontend/(user-protected)/conciliacao/_components";
import type { Candidate, QueueItem } from "@/frontend/(user-protected)/conciliacao/actions/reconciliation";
import { confirmText } from "@/frontend/(user-protected)/conciliacao/_utils/reconciliation";

// Conciliação (B5b) with sample data: one AT with suggestions, one without a hunter or suggestions.
const base = (id: string, o: Partial<QueueItem>): QueueItem => ({
  id, type: "DIAGNOSTICO", status: "SCHEDULED", bookedAt: "2026-11-27T14:00:00.000Z", scheduledOriginal: "2026-12-02T13:00:00.000Z", scheduledCurrent: "2026-12-02T13:00:00.000Z",
  origin: "SKILL", prospectNameRaw: id, companyNameRaw: null, hunterRaw: null, cnRaw: null, channelRaw: "WhatsApp", approachId: null, externalSource: null, pipedriveDealId: 95120, pipedriveStageId: 108,
  hunter: null, cn: null, contact: null, reschedules: 0, inQueue: true, suggestions: [], ...o,
});
const items: QueueItem[] = [
  base("Rafael Teixeira", {
    companyNameRaw: "Grupo Ferraz Alimentos", hunter: { id: "d", displayName: "Diego Souza" },
    suggestions: [
      { approachId: "s1", memberId: "d", hunter: "Diego Souza", status: "CONVERSATION", contactName: "Rafael Teixeira", companyName: "Grupo Ferraz", score: 1.3, level: "alta" },
      { approachId: "s2", memberId: "d", hunter: "Diego Souza", status: "IN_CADENCE", contactName: "Rafael T. Lima", companyName: "Ferraz Logística", score: 0.5, level: "baixa" },
    ],
  }),
  base("Bianca Moura", { companyNameRaw: "Clínica Vida", hunterRaw: "bia.m" }),
];
const hunters = [{ id: "d", name: "Diego Souza" }, { id: "c", name: "Carla Mendes" }];

export function GalleryConciliacao() {
  const [confirm, setConfirm] = useState<{ at: QueueItem; c: Candidate } | null>(null);
  const handlers: ReconcileHandlers = {
    onLink: (at, c) => setConfirm({ at, c }), onSearch: () => toast("Escolher outra"), onSetHunter: (_at, id) => toast(`Hunter: ${id}`),
    onMarkExternal: (_at, source) => toast(source === "EMAIL" ? "Marcada por e-mail" : "Indicação"),
  };
  return (
    <Panel title="Conciliação de ATs" description="Sugestões com o nível de semelhança, vincular com confirmação, escolher outra, definir hunter, indicação ou e-mail.">
      <div className="flex flex-col gap-3.5">{items.map((at) => <ReconcileCard key={at.id} at={at} hunters={hunters} busy={false} handlers={handlers} />)}</div>
      <ConfirmDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)} danger={false} title="Vincular a AT a esta abordagem?"
        text={confirm ? confirmText(confirm.at, confirm.c) : ""} confirmLabel="Vincular" onConfirm={() => { toast("Vinculada"); }} />
    </Panel>
  );
}
