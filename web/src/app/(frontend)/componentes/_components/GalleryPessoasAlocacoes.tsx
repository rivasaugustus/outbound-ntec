'use client';

import { useState } from "react";
import toast from "react-hot-toast";
import { UserX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Banner, Panel } from "@/components/app/ui";
import { CyclePicker } from "@/components/app/CyclePicker";
import { AddPersonDialog, PeopleTable, RolesDialog } from "@/frontend/(user-protected)/pessoas/_components";
import { AllocationDialog, AllocationGrid, type GridHunter, type GridWeek } from "@/frontend/(user-protected)/alocacoes/_components";
import { cellKey, indexAllocations } from "@/frontend/(user-protected)/alocacoes/_utils/grid";
import type { Person } from "@/frontend/(user-protected)/pessoas/actions/people";
import type { Allocation, SectorNode } from "@/frontend/(user-protected)/alocacoes/actions/allocations";

// Pessoas e papéis + Alocações (B2b) with sample data.
const P = (id: string, name: string, roles: Person["roles"], over: Partial<Person> = {}): Person => ({
  id, email: `${name.split(" ")[0].toLowerCase()}@polijunior.com.br`, displayName: name, messageName: null, login: name.split(" ")[0].toLowerCase(),
  pipedriveUserId: null, pipedriveHunterOptionId: null, isAdmin: false, active: true, roles, hasLoggedIn: true, lastSeenAt: "2026-11-29T18:00:00.000Z", ...over,
});
const people = [
  P("ana", "Ana Ribeiro", ["HUNTER"]), P("bruno", "Bruno Lima", ["HUNTER"]), P("gabriel", "Gabriel Lima", ["CN", "LO"]),
  P("igor", "Igor Mendes", ["GC"]), P("rafaela", "Rafaela Souza", []), P("julia", "Júlia Prado", ["INGRESSANTE"], { hasLoggedIn: false, lastSeenAt: null }),
  P("caio", "Caio Torres", ["HUNTER"], { active: false }),
];
const cycles = [{ id: "c26", code: "26.2", status: "ACTIVE" as const }, { id: "c27", code: "27.0", status: "PLANNED" as const }];
const sectors: SectorNode[] = [
  { id: "saude", name: "Saúde", active: true, subsectors: [{ id: "hosp", name: "Hospitais", active: true }, { id: "clin", name: "Clínicas", active: true }] },
  { id: "varejo", name: "Varejo", active: true, subsectors: [] },
];
const weeks: GridWeek[] = [6, 7, 8, 9].map((n) => ({ id: `w${n}`, number: n }));
const hunters: GridHunter[] = [{ id: "ana", displayName: "Ana Ribeiro" }, { id: "bruno", displayName: "Bruno Lima" }, { id: "julia", displayName: "Júlia Prado" }];
const A = (w: string, m: string, s: string, sub: string | null): Allocation => ({
  id: `${w}${m}`, weekId: w, memberId: m, sectorId: s, subsectorId: sub, experimentVariantId: null, member: { displayName: m },
  sector: { name: sectors.find((x) => x.id === s)!.name }, subsector: sub ? { name: "Hospitais" } : null,
});
const cells = indexAllocations({ w6: [A("w6", "ana", "saude", "hosp"), A("w6", "bruno", "varejo", null)], w7: [A("w7", "ana", "saude", null)], w8: [A("w8", "ana", "saude", "hosp"), A("w8", "bruno", "varejo", null)] });

export function GalleryPessoasAlocacoes() {
  const [roles, setRoles] = useState<Person | null>(null);
  const [adding, setAdding] = useState(false);
  const [cell, setCell] = useState<{ h: GridHunter; w: GridWeek } | null>(null);
  return (
    <>
      <Panel title="Tela: Pessoas e papéis (B2b)" actions={<><CyclePicker cycles={cycles} value="c26" onChange={() => {}} /><Button variant="light" onClick={() => setAdding(true)}>Adicionar pessoa</Button></>}>
        <div className="flex flex-col gap-3">
          <Banner icon={<UserX />} action={<Button variant="secondary" size="sm" onClick={() => setRoles(people[4])}>Definir papéis</Button>}>
            <b>1 pessoa entrou mas está sem papel:</b> Rafaela Souza. Ela vê a tela “Aguardando acesso”.
          </Banner>
          <PeopleTable people={people} cycleCode="26.2" onRoles={setRoles} onToggleActive={(p) => toast(`${p.active ? "Desativar" : "Reativar"} ${p.displayName}`)} />
        </div>
        <AddPersonDialog open={adding} onOpenChange={setAdding} domain="polijunior.com.br" cycleCode="26.2" onAdd={async () => { toast.success("Adicionada."); }} />
        <RolesDialog key={roles?.id ?? "none"} person={roles} cycleCode="26.2" onOpenChange={(o) => !o && setRoles(null)} onSave={async () => { toast.success("Papéis salvos."); }} />
      </Panel>
      <Panel title="Tela: Alocações (B2b)" actions={<Button variant="outline">Copiar S08 para S09</Button>}>
        <AllocationGrid hunters={hunters} weeks={weeks} currentWeekId="w8" cells={cells} editable onEdit={(h, w) => setCell({ h, w })} />
        <AllocationDialog key={cell ? cellKey(cell.w.id, cell.h.id) : "none"} title={cell ? `${cell.h.displayName} · S0${cell.w.number}` : null}
          current={cell ? cells.get(cellKey(cell.w.id, cell.h.id)) : undefined} sectors={sectors}
          onOpenChange={(o) => !o && setCell(null)} onSave={async () => { toast.success("Alocação salva."); }} />
      </Panel>
    </>
  );
}
