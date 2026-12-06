'use client';

import { useState } from "react";
import { fmtF, fmtRate, fmtScore } from "@/lib/outbound/hunter-score";
import { plural, weekName, wk } from "../_utils/competicao";
import type { CompetitionWeek } from "../actions/competicao";
import { Initials, Panel, Select, Table, TableWrap, Td, Th, Tr } from "@/components/app/ui";

/** Hunter da Semana ranking of one week of the cycle (latest first by default). */
export function WeekResults({ weeks }: { weeks: CompetitionWeek[] }) {
  const [id, setId] = useState(weeks.at(-1)?.weekId ?? "");
  const week = weeks.find((w) => w.weekId === id) ?? weeks.at(-1);
  if (!week) return null;
  const note = [week.partial && "Semana em andamento: a nota ainda muda.", week.pending > 0 && `${plural(week.pending, "AT passada sem resultado fica", "ATs passadas sem resultado ficam")} fora de agendadas e realizadas até o resultado chegar.`].filter(Boolean).join(" ");
  return (
    <Panel title="Resultado por semana" description={`Semana de segunda a domingo. ${note}`.trim()}
      actions={(
        <Select aria-label="Semana" className="w-auto" value={week.weekId} onChange={(e) => setId(e.target.value)}>
          {[...weeks].reverse().map((w) => <option key={w.weekId} value={w.weekId}>{weekName(w)}{w.winner ? ` · ${w.winner.name}` : ""}</option>)}
        </Select>
      )}>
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
                  <Td><span className="flex items-center gap-2"><Initials name={r.name} /><b className="text-heading">{r.name}</b></span></Td>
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
