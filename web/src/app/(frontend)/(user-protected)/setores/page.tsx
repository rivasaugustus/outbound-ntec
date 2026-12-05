'use client';

import { useState } from "react";
import toast from "react-hot-toast";
import { Plus } from "lucide-react";

import { createSector, createSize, deleteSector, deleteSize, sizeCode, updateSector, updateSize, useCompanySizes, useSectorTree, type Sector, type Subsector } from "./actions/taxonomy";
import { move, sortPatches } from "@/lib/ui/reorder";

import { Button } from "@/components/ui/button";
import { ConfirmDialog, ErrorState, LoadingState } from "@/components/app/ui";
import { PageHeader } from "@/components/app/shell/PageHeader";
import { NameDialog, PainDialog, SectorsPanel, SizesPanel } from "./_components";

const report = (e: unknown) => toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
/** For dialogs: show the error and rethrow so the dialog stays open. */
const fail = (e: unknown) => { report(e); throw e; };

// Setores e portes (LO): sector › subsector tree and company sizes. In use → deactivate, not delete.
export default function SetoresPage() {
  const sectors = useSectorTree();
  const sizes = useCompanySizes();
  const [naming, setNaming] = useState<{ parent: Sector | null } | null>(null);
  const [paining, setPaining] = useState<{ target: Subsector; isSub: boolean } | null>(null);
  const [removing, setRemoving] = useState<{ kind: "sector" | "size"; id: string; name: string } | null>(null);

  const reorder = async <T extends { id: string; sort: number }>(list: T[], i: number, dir: -1 | 1, save: (id: string, sort: number) => Promise<unknown>, refresh: () => Promise<unknown>) => {
    try { for (const p of sortPatches(move(list, i, dir))) await save(p.id, p.sort); } catch (e) { report(e); }
    await refresh();
  };

  const onToggleSector = async (s: Subsector, active: boolean) => {
    try { await updateSector(s.id, { active }); await sectors.mutate(); } catch (e) { report(e); }
  };
  const onNewName = async (name: string) => {
    const parent = naming?.parent ?? null;
    const siblings = parent ? parent.subsectors : sectors.data ?? [];
    try { await createSector(name, parent?.id ?? null, siblings.length * 10); toast.success(parent ? "Subsetor criado." : "Setor criado."); await sectors.mutate(); } catch (e) { fail(e); }
  };
  const onPain = async (pain: string) => {
    try { await updateSector(paining!.target.id, { pain: pain || null }); toast.success("Dor salva."); await sectors.mutate(); } catch (e) { fail(e); }
  };
  const onAddSize = async (label: string) => {
    try { await createSize(sizeCode(label), label, (sizes.data?.length ?? 0) * 10); await sizes.mutate(); } catch (e) { fail(e); }
  };

  const error = sectors.error || sizes.error;
  return (
    <>
      <PageHeader sub="Setor com empresas não é excluído, só desativado." actions={<Button variant="light" onClick={() => setNaming({ parent: null })}><Plus />Novo setor</Button>} />
      {error ? <ErrorState onRetry={() => { sectors.mutate(); sizes.mutate(); }} />
        : !sectors.data || !sizes.data ? <LoadingState rows={3} />
        : (
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <SectorsPanel
              sectors={sectors.data}
              onMove={(list, i, d) => reorder(list, i, d, (id, sort) => updateSector(id, { sort }), sectors.mutate)}
              onToggle={onToggleSector}
              onAddSub={(parent) => setNaming({ parent })}
              onDelete={(s) => setRemoving({ kind: "sector", id: s.id, name: s.name })}
              onPain={(target, isSub) => setPaining({ target, isSub })}
            />
            <SizesPanel
              sizes={sizes.data}
              onMove={(i, d) => reorder(sizes.data!, i, d, (id, sort) => updateSize(id, { sort }), sizes.mutate)}
              onToggle={async (s, active) => { try { await updateSize(s.id, { active }); await sizes.mutate(); } catch (e) { report(e); } }}
              onAdd={onAddSize}
              onDelete={(s) => setRemoving({ kind: "size", id: s.id, name: s.label })}
            />
          </div>
        )}

      <NameDialog key={naming ? naming.parent?.id ?? "root" : "none"} title={naming ? (naming.parent ? `Novo subsetor de ${naming.parent.name}` : "Novo setor") : null}
        confirm={naming?.parent ? "Criar subsetor" : "Criar setor"} onOpenChange={(o) => !o && setNaming(null)} onSave={onNewName} />
      <PainDialog key={paining?.target.id ?? "none"} target={paining?.target ?? null} isSub={!!paining?.isSub} onOpenChange={(o) => !o && setPaining(null)} onSave={onPain} />
      <ConfirmDialog
        open={!!removing} onOpenChange={(o) => !o && setRemoving(null)} word="EXCLUIR" confirmLabel="Excluir"
        title={`Excluir ${removing?.name ?? ""}?`} text="Não tem empresas ligadas. Essa ação não pode ser desfeita."
        onConfirm={async () => {
          try {
            if (removing!.kind === "sector") { await deleteSector(removing!.id); await sectors.mutate(); }
            else { await deleteSize(removing!.id); await sizes.mutate(); }
            toast.success(`${removing!.name} excluído.`);
          } catch (e) { fail(e); }
        }}
      />
    </>
  );
}
