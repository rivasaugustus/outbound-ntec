'use client';

import { useState } from "react";
import toast from "react-hot-toast";
import { Plus } from "lucide-react";

import { createBlock, removeBlock, useBlocks, type ManualBlock, type NewBlock } from "./actions/blocks";
import { useSectorTree } from "@/frontend/(user-protected)/setores/actions/taxonomy";

import { Button } from "@/components/ui/button";
import { ConfirmDialog, ErrorState, LoadingState } from "@/components/app/ui";
import { PageHeader } from "@/components/app/shell/PageHeader";
import { AutoBlocksTable, ManualBlocksTable, NewBlockDialog } from "./_components";

const report = (e: unknown) => toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");

// Bloqueios de empresa (LO, B5/P1): manual blocks; automatic 90-day ones shown for reference.
export default function BloqueiosPage() {
  const blocks = useBlocks();
  const sectors = useSectorTree();
  const [creating, setCreating] = useState(false);
  const [removing, setRemoving] = useState<ManualBlock | null>(null);

  const onCreate = async (b: NewBlock) => {
    try { await createBlock(b); toast.success(`${b.companyName} bloqueada.`); await blocks.mutate(); } catch (e) { report(e); throw e; }
  };

  return (
    <>
      <PageHeader sub={`Empresas que nenhum hunter pode cadastrar. Os bloqueios automáticos de ${blocks.data?.blockDays ?? 90} dias aparecem só para consulta.`}
        actions={<Button variant="light" onClick={() => setCreating(true)}><Plus />Novo bloqueio</Button>} />
      {blocks.error ? <ErrorState onRetry={() => blocks.mutate()} />
        : !blocks.data ? <LoadingState rows={3} />
        : (
          <>
            <section className="flex flex-col gap-2.5"><h2>Bloqueios manuais</h2><ManualBlocksTable blocks={blocks.data.manual} onRemove={setRemoving} /></section>
            <section className="flex flex-col gap-2.5">
              <div className="flex items-baseline justify-between gap-3"><h2>Bloqueios automáticos</h2>
                <span className="text-[13px] text-muted-foreground">Trabalhadas por um hunter nos últimos {blocks.data.blockDays} dias</span></div>
              <AutoBlocksTable blocks={blocks.data.automatic} />
            </section>
          </>
        )}
      <NewBlockDialog open={creating} onOpenChange={setCreating} sectors={(sectors.data ?? []).filter((s) => s.active).map((s) => ({ id: s.id, name: s.name }))} onCreate={onCreate} />
      <ConfirmDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)} confirmLabel="Remover"
        title={`Remover o bloqueio de ${removing?.company.name ?? ""}?`} text="Os hunters voltam a poder cadastrar a empresa (se ela não estiver no bloqueio automático)."
        onConfirm={async () => { try { await removeBlock(removing!.id); toast.success("Bloqueio removido."); await blocks.mutate(); } catch (e) { report(e); throw e; } }} />
    </>
  );
}
