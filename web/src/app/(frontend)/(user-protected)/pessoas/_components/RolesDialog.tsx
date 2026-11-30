'use client';

import { useState } from "react";
import type { Role } from "@/generated/prisma/enums";
import { Button } from "@/components/ui/button";
import { Dialog, Field, TextInput } from "@/components/app/ui";
import type { Person } from "../actions/people";
import { RoleChecks } from "./RoleChecks";

export type RolesSave = { roles: Role[]; pipedriveUserId: number | null; pipedriveHunterOptionId: number | null };
const toInt = (v: string) => (v.trim() === "" ? null : Number.parseInt(v, 10) || null);

/** Roles in the cycle + advanced Pipedrive IDs. Rendered with a `key` per person so it starts fresh. */
export function RolesDialog({ person, cycleCode, onOpenChange, onSave }: {
  person: Person | null; cycleCode: string; onOpenChange: (o: boolean) => void; onSave: (p: Person, v: RolesSave) => Promise<void>;
}) {
  const [roles, setRoles] = useState<Role[]>(person?.roles ?? []);
  const [pdUser, setPdUser] = useState(person?.pipedriveUserId?.toString() ?? "");
  const [pdOption, setPdOption] = useState(person?.pipedriveHunterOptionId?.toString() ?? "");
  const [busy, setBusy] = useState(false);
  if (!person) return null;

  const save = async () => {
    setBusy(true);
    try { await onSave(person, { roles, pipedriveUserId: toInt(pdUser), pipedriveHunterOptionId: toInt(pdOption) }); onOpenChange(false); } catch { /* page shows the error */ } finally { setBusy(false); }
  };

  return (
    <Dialog open onOpenChange={onOpenChange} title={`Papéis de ${person.displayName}`} description={`Ciclo ${cycleCode}. Sem nenhum papel, a pessoa sai do ciclo.`}
      footer={<><Button variant="secondary" onClick={() => onOpenChange(false)}>Cancelar</Button><Button disabled={busy} onClick={save}>Salvar papéis</Button></>}>
      <RoleChecks value={roles} onChange={setRoles} />
      <details>
        <summary className="cursor-pointer text-[13px] text-muted-foreground">Avançado: IDs do Pipedrive</summary>
        <div className="mt-2.5 grid gap-3 md:grid-cols-2">
          <Field label="ID de usuário" htmlFor="pd-u"><TextInput id="pd-u" inputMode="numeric" className="font-mono" value={pdUser} onChange={(e) => setPdUser(e.target.value)} /></Field>
          <Field label="Opção do campo Hunter" htmlFor="pd-o"><TextInput id="pd-o" inputMode="numeric" className="font-mono" value={pdOption} onChange={(e) => setPdOption(e.target.value)} /></Field>
        </div>
      </details>
    </Dialog>
  );
}
