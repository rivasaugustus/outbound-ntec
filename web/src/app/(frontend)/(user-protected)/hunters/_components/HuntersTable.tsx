import { pctText, type HunterRow } from "../_utils/hunters";
import { GoalMeter, Avatar, Signal, Table, TableWrap, Td, Th, Tr } from "@/components/app/ui";
import { cn } from "@/lib/utils";

const low = (pct: number | null) => pct !== null && pct < 80;

/** One row per hunter: the week's obligations (prototype 5.12). The name opens the drawer. */
export function HuntersTable({ rows, onOpen }: { rows: HunterRow[]; onOpen: (memberId: string) => void }) {
  return (
    <>
      <TableWrap>
        <Table aria-label="Hunters da semana">
          <thead>
            <tr>
              <Th>Hunter</Th><Th>Setor alocado</Th><Th>Empresas</Th><Th align="right">Toques</Th><Th align="right">% no dia</Th>
              <Th align="right">Atrasados</Th><Th align="right">Respostas</Th><Th align="right">ATs</Th><Th align="right">Avanços</Th><Th>Situação</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((h) => (
              <Tr key={h.memberId} className="cursor-pointer" onClick={() => onOpen(h.memberId)}>
                <Td>
                  <button type="button" className="flex items-center gap-2 text-left" onClick={(e) => { e.stopPropagation(); onOpen(h.memberId); }}>
                    <Avatar memberId={h.memberId} name={h.name} /><b className="text-heading underline-offset-2 hover:underline">{h.name}</b>
                  </button>
                </Td>
                <Td>{h.sector ?? <span className="text-subtle">sem alocação</span>}</Td>
                <Td className="min-w-[130px]">
                  {h.companyGoal === null ? <span className="text-subtle">{h.prospects ? `${h.companies} · sem meta` : "não prospecta"}</span> : (
                    <div className="flex flex-col gap-1">
                      <span className="text-[12.5px] tabular-nums">{h.companies} de {h.companyGoal}</span>
                      <GoalMeter value={h.companies} goal={h.companyGoal} tone="auto" label={`${h.companies} de ${h.companyGoal} empresas`} />
                    </div>
                  )}
                </Td>
                <Td align="right">{h.touches}</Td>
                <Td align="right" className={cn(low(h.onTime.pct) && "text-danger-text")}>{pctText(h.onTime.pct)}</Td>
                <Td align="right" className={cn(h.lateToday > 0 && "font-semibold text-danger-text")}>{h.lateToday}</Td>
                <Td align="right">{h.replies} <span className="text-subtle">({h.positive} pos.)</span></Td>
                <Td align="right" className="font-bold text-heading">{h.ats}</Td>
                <Td align="right">{h.advanced}</Td>
                <Td><Signal kind={h.status} /></Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      </TableWrap>
      <p className="text-xs text-subtle">
        Situação: Na meta = empresas na meta e nenhum toque atrasado. Perto = até 30% abaixo ou com poucos atrasados. Abaixo = o resto.
        Atrasados = toques que já deviam ter saído e continuam na fila hoje.
      </p>
    </>
  );
}
