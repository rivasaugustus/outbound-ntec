'use client';

import { useState } from "react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/app/ui";
import { CloseCycleZone, CreateCycleDialog, CyclePeople, CyclesTable, WeeksEditor } from "@/frontend/(user-protected)/ciclos/_components";
import type { CycleRow } from "@/frontend/(user-protected)/ciclos/actions/types";
import type { WeekDraft } from "@/frontend/(user-protected)/ciclos/_utils/weeks";

// Ciclos e semanas with sample data (B2a), to review without a session.
const cycles: CycleRow[] = [
  { id: "c27", code: "27.0", name: "Ciclo 27.0", kind: "CYCLE", status: "PLANNED", startsOn: "2027-02-01T00:00:00.000Z", endsOn: null, notes: null, _count: { weeks: 0 } },
  { id: "c26", code: "26.2", name: "Ciclo 26.2", kind: "CYCLE", status: "ACTIVE", startsOn: "2026-10-06T00:00:00.000Z", endsOn: "2026-12-19T00:00:00.000Z", notes: null, _count: { weeks: 11 } },
  { id: "h26", code: "Hacka 26.2", name: "Hackathon 26.2", kind: "HACKATHON", status: "CLOSED", startsOn: "2026-09-08T00:00:00.000Z", endsOn: "2026-09-26T00:00:00.000Z", notes: null, _count: { weeks: 3 } },
];
const weeks: WeekDraft[] = [7, 8, 9].map((n) => {
  const start = ["2026-11-17", "2026-11-24", "2026-12-01"][n - 7];
  const end = ["2026-11-21", "2026-11-28", "2026-12-05"][n - 7];
  return { id: `w${n}`, number: n, startsOn: start, endsOn: end, meetingOn: start, companyTarget: 10, atTarget: 12 };
});
const people = [
  { id: "a", displayName: "Ana Ribeiro", roles: ["HUNTER"] },
  { id: "g", displayName: "Gabriel Lima", roles: ["LO", "CN"] },
  { id: "i", displayName: "Igor Mendes", roles: ["GC"] },
];
const wait = () => new Promise<void>((r) => setTimeout(r, 300));

export function GalleryCiclos() {
  const [selected, setSelected] = useState("c26");
  const [creating, setCreating] = useState(false);
  return (
    <Panel title="Tela: Ciclos e semanas (B2a)" description="Dados de exemplo; salvar só mostra um aviso.">
      <div className="flex flex-col gap-[18px]">
        <div><Button variant="light" onClick={() => setCreating(true)}>Criar ciclo</Button></div>
        <CyclesTable cycles={cycles} selectedId={selected} onSelect={setSelected} onActivate={(c) => toast(`Ativar ${c.code}`)} onDelete={(c) => toast(`Excluir ${c.code}`)} />
        <WeeksEditor cycleCode="Ciclo 26.2" editable weeks={weeks} today="2026-11-30" onSave={async (c) => { await wait(); toast.success(`${c.length} semana(s) salvas.`); }} onAddNext={async () => { await wait(); toast.success("S10 criada."); }} />
        <CyclePeople people={people} />
        <CloseCycleZone code="26.2" onClose={async () => { toast.success("Ciclo 26.2 encerrado."); }} />
      </div>
      <CreateCycleDialog open={creating} onOpenChange={setCreating} cycles={cycles} onCreate={async () => { await wait(); toast.success("Criado."); }} />
    </Panel>
  );
}
