'use client';

import { Calendar, Clock, Contact, Info, RotateCcw } from "lucide-react";
import type { DueResumption } from "../actions/resumptions";
import { lateLabel } from "../_utils/resumptions";
import { ddmm } from "@/lib/date-only";

import { Button } from "@/components/ui/button";
import { Badge, Card, PersonaBadge } from "@/components/app/ui";

/** A retomada due today or late (prototype `retCard`). "Registrar contato avulso" is deferred (no model yet). */
export function ResumptionCard({ r, busy, onRestart, onReschedule, onClose, onOpen }: {
  r: DueResumption; busy: boolean; onRestart: () => void; onReschedule: () => void; onClose: () => void; onOpen: () => void;
}) {
  const c = r.contact;
  const late = r.lateDays > 0;
  return (
    <article aria-label={c.name}>
      <Card attention={late} className="grid gap-x-6 gap-y-3 md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[15px] font-bold text-heading">{c.name}</h3>
            <Badge tone={late ? "danger" : "warn"}>{late ? <Clock /> : <RotateCcw />}{lateLabel(r.lateDays)}</Badge>
            {r.finished && <Badge tone="outline">cadência concluída</Badge>}
          </div>
          <div className="text-[13px] text-muted-foreground">
            {c.jobTitle.trim() || <span className="text-subtle">{c.headline || "sem cargo"}</span>} · {c.company ? c.company.name : <span className="text-warn-text">sem empresa</span>}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-muted-foreground">
            {c.company && <span>{c.company.sector}{c.company.subsector ? ` › ${c.company.subsector}` : ""}</span>}
            {c.persona && <PersonaBadge name={c.persona.label} confirmed={c.personaConfirmed} />}
            <span>último toque: {r.lastTouch ? `${r.lastTouch.label}${r.lastTouch.round > 1 ? ` (R${r.lastTouch.round})` : ""}` : "nenhum"}</span>
            <span>retomada marcada para {ddmm(r.resumeOn)}</span>
          </div>
          {r.reason && (
            <p className="mt-1.5 flex items-start gap-2 rounded-control bg-white/[.04] px-3 py-2 text-[13px]">
              <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden /><span><b className="text-heading">Motivo:</b> {r.reason}</span>
            </p>
          )}
        </div>
        <div className="flex flex-col items-start gap-2 md:items-end">
          <Button disabled={busy} onClick={onRestart}><RotateCcw />Recomeçar cadência (rodada {r.round + 1})</Button>
          <div className="flex flex-wrap gap-1">
            <Button variant="ghost" size="sm" onClick={onOpen}><Contact />Ver ficha</Button>
            <Button variant="ghost" size="sm" disabled={busy} onClick={onReschedule}><Calendar />Trocar a data</Button>
            <Button variant="danger-ghost" size="sm" disabled={busy} onClick={onClose}>Encerrar</Button>
          </div>
        </div>
      </Card>
    </article>
  );
}
