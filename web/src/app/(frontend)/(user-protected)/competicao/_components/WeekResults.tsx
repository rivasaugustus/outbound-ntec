'use client';

import { useState } from "react";
import { fmtF, fmtRate, fmtScore } from "@/lib/outbound/hunter-score";
import { closedWeightsText, closeConfirmText, defaultWeek, pendingText, weekName, weekStatus, weekTag, wk } from "../_utils/competicao";
import type { HunterScoreConfig } from "@/lib/outbound/hunter-score";
import type { CompetitionWeek } from "../actions/competicao";
import { Lock, LockOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Avatar, Panel, Select, Table, TableWrap, Td, Th, Tr } from "@/components/app/ui";
import { cn } from "@/lib/utils";

export type WeekActions = { onClose: (weekId: string) => Promise<void>; onReopen: (weekId: string) => Promise<void> };
const TONE = { ok: "text-ok", warn: "text-warn-text", neutral: "text-muted-foreground" } as const;

/** Hunter da Semana ranking of one week of the cycle (latest first by default). */
export function WeekResults({ weeks, config, lo }: { weeks: CompetitionWeek[]; config: HunterScoreConfig; lo?: WeekActions }) {
  const [id, setId] = useState(() => defaultWeek(weeks));
  const [confirm, setConfirm] = useState<"close" | "reopen" | null>(null);
  const week = weeks.find((w) => w.weekId === id) ?? weeks.at(-1);
  if (!week) return null;
  const status = weekStatus(week);
  const pending = pendingText(week);
  const oldWeights = closedWeightsText(week.closed, config);
  return (
    <Panel title="Resultado por semana" description={`Semana de segunda a domingo.${pending ? ` ${pending}` : ""}`}
      actions={(
        <Select aria-label="Semana" className="w-auto" value={week.weekId} onChange={(e) => setId(e.target.value)}>
          {[...weeks].reverse().map((w) => <option key={w.weekId} value={w.weekId}>{weekName(w)}{w.winner ? ` · ${w.winner.name}` : ""}{weekTag(w)}</option>)}
        </Select>
      )}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2" role="status" aria-label={`Situação de ${wk(week.number)}`}>
        <span className={cn("flex items-center gap-1.5 text-[13px]", TONE[status.tone])}>{week.closed && <Lock className="size-3.5" aria-hidden />}{status.text}{oldWeights && <span className="text-muted-foreground"> {oldWeights}</span>}</span>
        {lo && week.closable && <Button size="sm" onClick={() => setConfirm("close")}><Lock />Fechar semana</Button>}
        {lo && week.closed && <Button variant="outline" size="sm" onClick={() => setConfirm("reopen")}><LockOpen />Reabrir</Button>}
      </div>
      {lo && (
        <ConfirmDialog open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)} danger={confirm === "reopen"}
          title={confirm === "close" ? `Fechar ${wk(week.number)}?` : `Reabrir ${wk(week.number)}?`}
          confirmLabel={confirm === "close" ? "Fechar semana" : "Reabrir semana"}
          text={confirm === "close" ? closeConfirmText(week) : "O resultado oficial é apagado e a semana volta a ser recalculada com os pesos atuais. Fica registrado no histórico."}
          onConfirm={() => (confirm === "close" ? lo.onClose(week.weekId) : lo.onReopen(week.weekId))} />
      )}
      {week.ranking.length === 0 ? <p className="text-[13px] text-muted-foreground">Ninguém pontuou em {wk(week.number)}.</p> : (
        <TableWrap className="border-0 bg-transparent">
          <Table aria-label={`Ranking de ${wk(week.number)}`}>
            <thead>
              <tr>
                <Th>#</Th><Th>Hunter</Th>
                <Th align="right" title="ATs marcadas na semana">M</Th><Th align="right" title="ATs agendadas para a semana">C</Th>
                <Th align="right" title="ATs realizadas">R</Th><Th align="right" title="No-shows (C − R)">No-show</Th>
                <Th align="right" title="Aprofundamentos">A</Th><Th align="right" title="Propostas">P</Th>
                <Th align="right">Pontos</Th><Th align="right" title="Comparecimento: realizadas ÷ agendadas">Taxa bruta</Th>
                <Th align="right" title="Comparecimento suavizado com K e o esperado">Taxa suavizada</Th><Th align="right" title="Fator de comparecimento">F</Th><Th align="right">Nota</Th>
              </tr>
            </thead>
            <tbody>
              {week.ranking.map((r) => (
                <Tr key={r.memberId}>
                  <Td className="font-bold text-heading tabular-nums">{r.position}º</Td>
                  <Td><span className="flex items-center gap-2"><Avatar memberId={r.memberId} name={r.name} /><b className="text-heading">{r.name}</b></span></Td>
                  <Td align="right">{r.M}</Td><Td align="right">{r.C}</Td><Td align="right">{r.R}</Td>
                  <Td align="right" className={r.noShows > 0 ? "text-danger-text" : undefined}>{r.noShows}</Td>
                  <Td align="right">{r.A}</Td><Td align="right">{r.P}</Td>
                  <Td align="right">{fmtScore(r.points)}</Td><Td align="right">{fmtRate(r.rawRate)}</Td>
                  <Td align="right">{fmtRate(r.smoothedRate)}</Td><Td align="right">{fmtF(r.f)}</Td>
                  <Td align="right" className="font-bold text-heading">{fmtScore(r.score)}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      )}
    </Panel>
  );
}
