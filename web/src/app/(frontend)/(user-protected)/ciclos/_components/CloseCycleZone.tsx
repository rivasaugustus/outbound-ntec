'use client';

import { useState } from "react";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/app/ui";

/** Danger zone: closing freezes the official scoreboard (A5) and stops goals. Type the code to confirm. */
export function CloseCycleZone({ code, onClose }: { code: string; onClose: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-danger-line/60 px-5 py-4">
      <div>
        <h3>Encerrar o ciclo {code}</h3>
        <p className="text-[13px] text-muted-foreground">Congela o placar oficial e para de contar metas. Não dá para desfazer.</p>
      </div>
      <Button variant="danger-ghost" onClick={() => setOpen(true)}><Lock />Encerrar ciclo</Button>
      <ConfirmDialog open={open} onOpenChange={setOpen} title={`Encerrar o ciclo ${code}?`} word={code} confirmLabel="Encerrar ciclo"
        text="O placar oficial é congelado com os números de agora e as metas param de contar. Essa ação não pode ser desfeita."
        onConfirm={onClose} />
    </section>
  );
}
