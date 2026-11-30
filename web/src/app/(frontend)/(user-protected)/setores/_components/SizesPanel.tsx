'use client';

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Panel, TextInput } from "@/components/app/ui";
import { cn } from "@/lib/utils";
import type { CompanySize } from "../actions/taxonomy";
import { ActiveSwitch, OrderButtons } from "./OrderButtons";

export function SizesPanel({ sizes, onMove, onToggle, onAdd, onDelete }: {
  sizes: CompanySize[]; onMove: (index: number, dir: -1 | 1) => void; onToggle: (s: CompanySize, v: boolean) => void;
  onAdd: (label: string) => Promise<void>; onDelete: (s: CompanySize) => void;
}) {
  const [label, setLabel] = useState("");
  const add = async () => { try { await onAdd(label.trim()); setLabel(""); } catch { /* page shows the error */ } };
  return (
    <Panel title="Portes" description="Na ordem em que aparecem nos filtros.">
      <div className="flex flex-col gap-1.5">
        {sizes.map((s, i) => (
          <div key={s.id} className={cn("flex items-center justify-between rounded-control bg-white/[.04] px-2.5 py-1", !s.active && "opacity-65")}>
            <span className="text-[13px]"><b className="text-heading">{s.label}</b> <span className="text-muted-foreground">· {s.companies}</span></span>
            <span className="flex items-center gap-1">
              <ActiveSwitch active={s.active} label={s.label} onChange={(v) => onToggle(s, v)} />
              <OrderButtons label={s.label} first={i === 0} last={i === sizes.length - 1} onMove={(d) => onMove(i, d)} />
              {s.companies === 0 && <Button variant="danger-ghost" size="icon-sm" aria-label={`Excluir ${s.label}`} onClick={() => onDelete(s)}><Trash2 /></Button>}
            </span>
          </div>
        ))}
        <form className="mt-1 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (label.trim()) add(); }}>
          <TextInput className="h-[30px]" placeholder="Novo porte" aria-label="Novo porte" value={label} onChange={(e) => setLabel(e.target.value)} />
          <Button type="submit" variant="secondary" size="sm" disabled={!label.trim()}>Adicionar</Button>
        </form>
      </div>
    </Panel>
  );
}
