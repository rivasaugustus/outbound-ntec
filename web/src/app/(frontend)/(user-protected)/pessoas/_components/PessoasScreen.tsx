'use client';

import { useState } from "react";
import toast from "react-hot-toast";
import { UserPlus, UserX } from "lucide-react";

import { useCycles } from "@/frontend/(user-protected)/ciclos/actions/cycles";
import { createPerson, setRoles, updatePerson, usePeople, type Person } from "../actions/people";
import { isWaiting } from "../_utils/people";

import { Button } from "@/components/ui/button";
import { Banner, ConfirmDialog, ErrorState, LoadingState } from "@/components/app/ui";
import { CyclePicker, defaultCycleId } from "@/components/app/CyclePicker";
import { PageHeader } from "@/components/app/shell/PageHeader";
import { AddPersonDialog } from "./AddPersonDialog";
import { PeopleTable } from "./PeopleTable";
import { RolesDialog, type RolesSave } from "./RolesDialog";

const fail = (e: unknown) => { toast.error(e instanceof Error ? e.message : "Não foi possível salvar."); throw e; };

// Pessoas e papéis (GC e LO, B1): roles per cycle, people added before first login, deactivate/reactivate.
export function PessoasScreen({ domain }: { domain: string }) {
  const cycles = useCycles();
  const [picked, setPicked] = useState<string | null>(null);
  const cycleId = picked ?? defaultCycleId(cycles.data);
  const people = usePeople(cycleId);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Person | null>(null);
  const [toggling, setToggling] = useState<Person | null>(null);
  const code = people.data?.cycle.code ?? cycles.data?.find((c) => c.id === cycleId)?.code ?? "";
  const waiting = (people.data?.members ?? []).filter(isWaiting);

  const onAdd = async (p: { displayName: string; email: string; roles: Person["roles"] }) => {
    try { await createPerson({ ...p, cycleId: cycleId! }); toast.success(`${p.displayName} adicionada.`); await people.mutate(); } catch (e) { fail(e); }
  };
  const onSaveRoles = async (p: Person, v: RolesSave) => {
    try {
      await setRoles(p.id, v.roles, cycleId!);
      if (v.pipedriveUserId !== p.pipedriveUserId || v.pipedriveHunterOptionId !== p.pipedriveHunterOptionId) {
        await updatePerson(p.id, { pipedriveUserId: v.pipedriveUserId, pipedriveHunterOptionId: v.pipedriveHunterOptionId });
      }
      toast.success(`Papéis de ${p.displayName} salvos.`);
      await people.mutate();
    } catch (e) { fail(e); }
  };

  return (
    <>
      <PageHeader
        sub="Papéis valem por ciclo e uma pessoa pode ter vários. Pessoas são desativadas, nunca excluídas."
        actions={<>
          {cycles.data && <CyclePicker cycles={cycles.data} value={cycleId} onChange={setPicked} />}
          <Button variant="light" disabled={!cycleId} onClick={() => setAdding(true)}><UserPlus />Adicionar pessoa</Button>
        </>}
      />
      {waiting.length > 0 && (
        <Banner icon={<UserX />} action={<Button variant="secondary" size="sm" onClick={() => setEditing(waiting[0])}>Definir papéis</Button>}>
          <b>{waiting.length === 1 ? "1 pessoa entrou mas está sem papel:" : `${waiting.length} pessoas entraram mas estão sem papel:`}</b>{" "}
          {waiting.map((p) => p.displayName).join(", ")}. {waiting.length === 1 ? "Ela vê" : "Elas veem"} a tela “Aguardando acesso”.
        </Banner>
      )}
      {cycles.error || people.error ? <ErrorState onRetry={() => { cycles.mutate(); people.mutate(); }} />
        : !people.data ? <LoadingState rows={4} />
        : <PeopleTable people={people.data.members} cycleCode={code} onRoles={setEditing} onToggleActive={setToggling} />}

      <AddPersonDialog open={adding} onOpenChange={setAdding} domain={domain} cycleCode={code} onAdd={onAdd} />
      <RolesDialog key={editing?.id ?? "none"} person={editing} cycleCode={code} onOpenChange={(o) => !o && setEditing(null)} onSave={onSaveRoles} />
      <ConfirmDialog
        open={!!toggling} onOpenChange={(o) => !o && setToggling(null)}
        danger={!!toggling?.active} confirmLabel={toggling?.active ? "Desativar" : "Reativar"}
        title={toggling?.active ? `Desativar ${toggling?.displayName}?` : `Reativar ${toggling?.displayName}?`}
        text={toggling?.active
          ? "A pessoa perde o acesso, mas o histórico (contatos, toques, ATs) fica preservado. Dá para reativar depois."
          : "A pessoa volta a poder entrar. Os papéis do ciclo precisam ser definidos de novo se ela não tiver nenhum."}
        onConfirm={async () => {
          try { await updatePerson(toggling!.id, { active: !toggling!.active }); toast.success(toggling!.active ? "Pessoa desativada." : "Pessoa reativada."); await people.mutate(); } catch (e) { fail(e); }
        }}
      />
    </>
  );
}
