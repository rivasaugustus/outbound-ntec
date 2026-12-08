import type { FullPanel } from "../actions/painel";
import { GoalMeter, Panel, Table, TableWrap, Td, Th, Tr } from "@/components/app/ui";
import { Avatar } from "@/components/app/Avatar";

const fmt = (v: number) => String(v).replace(".", ",");

/** Q7: ATs per hunter vs the even share of the team target (reference only). */
export function HunterAtsPanel({ p }: { p: FullPanel }) {
  const share = p.hunters[0]?.share ?? null;
  return (
    <Panel title="ATs por hunter" description={share === null ? "Sem meta de ATs nesta semana." : `A meta é da equipe. A parte de cada um (${fmt(share)}) é só referência.`}>
      <TableWrap className="border-0 bg-transparent">
        <Table aria-label="ATs por hunter">
          <thead><tr><Th>Hunter</Th><Th>Setor</Th><Th align="right">ATs</Th>{share !== null && <Th className="w-2/5">vs. referência</Th>}</tr></thead>
          <tbody>
            {p.hunters.map((h) => (
              <Tr key={h.memberId}>
                <Td><span className="flex items-center gap-2"><Avatar memberId={h.memberId} name={h.name} /><b className="text-heading">{h.name}</b></span></Td>
                <Td>
                  {h.sector ?? <span className="text-subtle">sem alocação</span>}
                  {h.cadenceSector && h.cadenceSector !== h.sector && <div className="text-[12px] text-muted-foreground">em cadência: {h.cadenceSector}</div>}
                </Td>
                <Td align="right" className="font-bold text-heading tabular-nums">{h.ats}</Td>
                {share !== null && <Td><GoalMeter value={h.ats} goal={share} tone={h.ats >= share ? "ok" : "neutral"} label={`${h.ats} de ${fmt(share)}`} /></Td>}
              </Tr>
            ))}
            {p.noHunter > 0 && (
              <Tr><Td colSpan={2} className="text-muted-foreground">Sem hunter (conciliação)</Td><Td align="right" className="tabular-nums">{p.noHunter}</Td>{share !== null && <Td />}</Tr>
            )}
          </tbody>
        </Table>
      </TableWrap>
    </Panel>
  );
}
