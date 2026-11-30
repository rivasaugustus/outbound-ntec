'use client';

import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card, Panel } from "@/components/app/ui";
import { cn } from "@/lib/utils";
import type { Sector, Subsector } from "../actions/taxonomy";
import { ActiveSwitch, OrderButtons } from "./OrderButtons";

type Props = {
  sectors: Sector[];
  onMove: (list: Subsector[], index: number, dir: -1 | 1) => void;
  onToggle: (s: Subsector, active: boolean) => void;
  onAddSub: (parent: Sector) => void;
  onDelete: (s: Subsector) => void;
};

/** Sector › subsector (two levels). In use → deactivate; unused and without subsectors → delete. */
export function SectorsPanel({ sectors, onMove, onToggle, onAddSub, onDelete }: Props) {
  return (
    <Panel title="Setor › subsetor" description="Dois níveis. Ordene com as setas; é a ordem dos filtros e formulários.">
      <div className="flex flex-col gap-2">
        {sectors.map((s, i) => (
          <Card key={s.id} className={cn("px-3 py-2.5", !s.active && "opacity-65")}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <OrderButtons label={s.name} first={i === 0} last={i === sectors.length - 1} onMove={(d) => onMove(sectors, i, d)} />
                <b className="text-heading">{s.name}</b>
                <span className="text-[13px] text-muted-foreground">{s.companies} empresas</span>
                {!s.active && <Badge>inativo</Badge>}
              </span>
              <span className="flex items-center gap-1">
                <ActiveSwitch active={s.active} label={s.name} onChange={(v) => onToggle(s, v)} />
                <Button variant="ghost" size="sm" onClick={() => onAddSub(s)}><Plus />Subsetor</Button>
                {s.companies === 0 && s.subsectors.length === 0 && (
                  <Button variant="danger-ghost" size="icon-sm" aria-label={`Excluir ${s.name}`} onClick={() => onDelete(s)}><Trash2 /></Button>
                )}
              </span>
            </div>
            {s.subsectors.length > 0 && (
              <div className="mt-2 ml-16 flex flex-col gap-1.5">
                {s.subsectors.map((x, j) => (
                  <div key={x.id} className={cn("flex items-center justify-between rounded-control bg-white/[.04] px-2.5 py-1", !x.active && "opacity-65")}>
                    <span className="flex items-center gap-1.5 text-[13px]">
                      <OrderButtons label={x.name} first={j === 0} last={j === s.subsectors.length - 1} onMove={(d) => onMove(s.subsectors, j, d)} />
                      <b className="text-heading">{x.name}</b><span className="text-muted-foreground">· {x.companies} empresas</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <ActiveSwitch active={x.active} label={x.name} onChange={(v) => onToggle(x, v)} />
                      {x.companies === 0 && <Button variant="danger-ghost" size="icon-sm" aria-label={`Excluir ${x.name}`} onClick={() => onDelete(x)}><Trash2 /></Button>}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        ))}
      </div>
    </Panel>
  );
}
