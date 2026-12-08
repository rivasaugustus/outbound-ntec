import type { Evolution } from "../actions/evolucao";
import { LOT_COLUMNS, lotCells, wk } from "../_utils/evolucao";
import { Panel, Table, TableWrap, Td, Th, Tr } from "@/components/app/ui";

/**
 * Por lote (user decision 2026-12-08): each week's companies and what their contacts gave. The
 * contacts of a lot are imported, as a rule, the week after, and their replies and ATs count for the
 * lot whenever they come, so recent lots are still filling.
 */
export function LotsView({ data }: { data: Evolution }) {
  const lots = data.lots.filter((l) => l.companies || l.contacts);
  return (
    <Panel
      title="Resultado por lote"
      description="Lote = semana em que a empresa foi prospectada. Os contatos dela costumam entrar na semana seguinte, e as respostas e ATs contam para o lote quando chegarem: os lotes recentes ainda estão enchendo."
    >
      {!lots.length ? <p className="text-sm text-muted-foreground">Nenhuma empresa prospectada nas semanas do ciclo ainda.</p> : (
        <TableWrap>
          <Table aria-label="Resultado por lote">
            <thead><tr><Th>Lote</Th>{LOT_COLUMNS.map((c) => <Th key={c} align="right">{c}</Th>)}</tr></thead>
            <tbody>
              {lots.flatMap((l) => [
                <Tr key={l.weekId}>
                  <Td className="font-semibold text-heading">{wk(l.number)}</Td>
                  {lotCells(l).map((c, i) => <Td key={i} align="right" className="whitespace-nowrap font-semibold tabular-nums">{c}</Td>)}
                </Tr>,
                ...l.hunters.map((h) => (
                  <Tr key={`${l.weekId}-${h.memberId}`}>
                    <Td className="pl-6 text-muted-foreground">{h.name}</Td>
                    {lotCells(h).map((c, i) => <Td key={i} align="right" className="whitespace-nowrap tabular-nums text-muted-foreground">{c}</Td>)}
                  </Tr>
                )),
              ])}
            </tbody>
          </Table>
        </TableWrap>
      )}
    </Panel>
  );
}
