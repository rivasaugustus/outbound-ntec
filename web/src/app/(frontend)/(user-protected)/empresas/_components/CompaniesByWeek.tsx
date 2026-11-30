'use client';

import { Pencil, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState, Table, TableWrap, Td, Th, Tr } from "@/components/app/ui";
import { weekCode } from "@/lib/period-label";
import { groupByWeek } from "../_utils/companies";
import type { Prospection } from "../actions/companies";

const ARTICLE = { FEMININO: "a", MASCULINO: "o", SEM_ARTIGO: "sem" } as const;

export function CompaniesByWeek({ list, currentWeek, target, onEdit }: { list: Prospection[]; currentWeek: number | null; target: number | null; onEdit: (p: Prospection) => void }) {
  if (!list.length) return <EmptyState icon={Building2} title="Nenhuma empresa ainda" text="Cadastre as empresas que você prospectou no Sales Navigator." />;
  return (
    <>
      {groupByWeek(list).map(({ week, items }) => (
        <section key={week ?? "none"} className="flex flex-col gap-2.5">
          <div className="flex items-baseline justify-between gap-3">
            <h2>{week ? weekCode(week) : "Sem semana"}</h2>
            <span className="text-[13px] text-muted-foreground">{items.length} {items.length === 1 ? "empresa" : "empresas"}{week === currentWeek && target ? ` · meta ${target}` : ""}</span>
          </div>
          <TableWrap>
            <Table>
              <thead><tr><Th>Empresa</Th><Th>Setor › subsetor</Th><Th>Porte</Th><Th>Artigo</Th><Th align="right">Contatos</Th><Th>Pendências</Th><Th /></tr></thead>
              <tbody>
                {items.map((p) => (
                  <Tr key={p.id}>
                    <Td className="font-semibold text-heading">{p.company.name}</Td>
                    <Td>{p.company.sector.name}{p.company.subsector ? ` › ${p.company.subsector.name}` : ""}</Td>
                    <Td>{p.company.size?.label ?? <span className="text-subtle">—</span>}</Td>
                    <Td>{ARTICLE[p.company.gender]}</Td>
                    <Td align="right">{p.contacts}</Td>
                    <Td>{p.contacts === 0 && <Badge tone="warn">sem contatos</Badge>}</Td>
                    <Td align="right"><Button variant="ghost" size="icon-sm" aria-label={`Editar ${p.company.name}`} onClick={() => onEdit(p)}><Pencil /></Button></Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        </section>
      ))}
    </>
  );
}
