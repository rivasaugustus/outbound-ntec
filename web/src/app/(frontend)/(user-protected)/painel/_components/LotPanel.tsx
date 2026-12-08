import type { FullPanel } from "../actions/painel";
import { importsText, pctOf } from "../_utils/painel";
import { Panel, Stat } from "@/components/app/ui";

const br = (v: number | null) => (v === null ? "—" : String(v).replace(".", ","));

/**
 * Lote (user decision 2026-12-08): the contacts imported in week n come, as a rule, from the companies
 * prospected in week n-1. Shows what the week imported by lot and how the n-1 lot is doing; its replies
 * and ATs count whenever they come.
 */
export function LotPanel({ p }: { p: FullPanel }) {
  const lot = p.lot;
  const name = lot ? `S${String(lot.number).padStart(2, "0")}` : null;
  return (
    <Panel
      title={lot ? `Lote ${name}: as empresas da semana passada` : "Lote da semana passada"}
      description={importsText(p.imports, lot?.number ?? null)}
    >
      {!lot ? <p className="text-[13px] text-muted-foreground">Esta é a primeira semana do ciclo: ainda não há lote anterior.</p> : (
        <div className="flex flex-wrap gap-x-8 gap-y-3">
          <Stat value={lot.companies} label="empresas prospectadas" />
          <Stat value={lot.contacts} label="contatos importados" />
          <Stat value={br(lot.contactsPerCompany)} label="contatos por empresa" />
          <Stat value={pctOf(lot.replyRate)} label={`resposta · ${lot.replies} de ${lot.sent} toques`} />
          <Stat value={lot.positive} label="positivas" />
          <Stat value={lot.ats} label={`ATs · ${pctOf(lot.contactToAt)} dos contatos`} />
        </div>
      )}
    </Panel>
  );
}
