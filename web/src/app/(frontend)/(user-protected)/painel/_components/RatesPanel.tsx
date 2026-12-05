'use client';

import { useState } from "react";
import type { FullPanel } from "../actions/painel";
import { barWidth, pctOf, rateRows, type RateBy } from "../_utils/painel";
import { Panel, Segmented, Table, TableWrap, Td, Th, Tr } from "@/components/app/ui";

const FIRST: Record<RateBy, string> = { step: "Passo", channel: "Canal", template: "Modelo" };

/** Q8: reply and positive-reply rates by step, channel or template, cycle-to-date. */
export function RatesPanel({ rates }: { rates: FullPanel["rates"] }) {
  const [by, setBy] = useState<RateBy>("step");
  const rows = rateRows(rates, by);
  return (
    <Panel
      title="Taxa de resposta por toque"
      description="No ciclo até agora: na semana a amostra é pequena demais para comparar passos."
      actions={<Segmented label="Agrupar por" value={by} onChange={setBy} options={[{ value: "step", label: "Por toque" }, { value: "channel", label: "Por canal" }, { value: "template", label: "Por modelo" }]} />}
    >
      <TableWrap className="border-0 bg-transparent">
        <Table aria-label={`Taxa de resposta por ${FIRST[by].toLowerCase()}`}>
          <thead><tr><Th>{FIRST[by]}</Th><Th align="right">Toques</Th><Th className="w-1/3">Resposta</Th><Th align="right" /><Th align="right">Positiva</Th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <Tr key={r.key}>
                <Td className="font-semibold text-heading">{r.label}</Td>
                <Td align="right" className="tabular-nums">{r.sent}</Td>
                {r.sent === 0
                  // replies before the first touch: no base for a rate, show the count
                  ? <Td colSpan={3} className="text-[13px] text-muted-foreground">{r.replies.n} {r.replies.n === 1 ? "resposta" : "respostas"} ({r.positive.n} {r.positive.n === 1 ? "positiva" : "positivas"}), sem toque como base</Td>
                  : (
                    <>
                      <Td><div className="h-1.5 overflow-hidden rounded bg-white/[.08]"><i className="block h-full rounded bg-ntec-text" style={{ width: `${barWidth(r.replies)}%` }} /></div></Td>
                      <Td align="right" className="whitespace-nowrap tabular-nums">{pctOf(r.replies)}</Td>
                      <Td align="right" className="whitespace-nowrap tabular-nums">{pctOf(r.positive)}</Td>
                    </>
                  )}
              </Tr>
            ))}
          </tbody>
        </Table>
      </TableWrap>
      <p className="mt-2 text-xs text-subtle">
        Barras na escala de 0 a 20%. A resposta conta no toque que a gerou{rates.unknownOrigin > 0 && `; ${rates.unknownOrigin} sem toque de origem ficam de fora`}.
      </p>
    </Panel>
  );
}
