import type { ConversionRow, FullPanel } from "../actions/painel";
import { pctOf } from "../_utils/painel";
import { Panel, Table, TableWrap, Td, Th, Tr } from "@/components/app/ui";

function ConversionTable({ title, first, rows }: { title: string; first: string; rows: ConversionRow[] }) {
  return (
    <Panel title={title} description="Persona confirmada pelo hunter, não a sugestão. No ciclo até agora.">
      <TableWrap className="border-0 bg-transparent">
        <Table aria-label={title}>
          <thead><tr><Th>{first}</Th><Th align="right">Positiva → AT</Th><Th align="right">Prospect → AT</Th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <Tr key={r.key || "none"}>
                <Td className={r.key ? "text-heading" : "text-muted-foreground"}>{r.label}</Td>
                <Td align="right" className="whitespace-nowrap tabular-nums">{pctOf(r.positiveToAt)} <span className="text-xs text-subtle">({r.ats}/{r.positive})</span></Td>
                <Td align="right" className="whitespace-nowrap tabular-nums">{pctOf(r.prospectToAt)} <span className="text-xs text-subtle">({r.allAts}/{r.prospects})</span></Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      </TableWrap>
    </Panel>
  );
}

/** Q9: positive reply → AT and prospect → AT, by sector and by persona. */
export function ConversionPanels({ conversion }: { conversion: FullPanel["conversion"] }) {
  return (
    <div className="grid gap-3.5 lg:grid-cols-2">
      <ConversionTable title="Conversão por setor" first="Setor" rows={conversion.bySector} />
      <ConversionTable title="Conversão por persona" first="Persona" rows={conversion.byPersona} />
    </div>
  );
}
