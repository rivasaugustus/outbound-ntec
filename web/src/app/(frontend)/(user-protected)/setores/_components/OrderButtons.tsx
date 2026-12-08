'use client';

import { ArrowDown, ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";

export function OrderButtons({ label, first, last, onMove }: { label: string; first: boolean; last: boolean; onMove: (dir: -1 | 1) => void }) {
  return (
    <span className="flex">
      <Button variant="ghost" size="icon-sm" disabled={first} aria-label={`Subir ${label}`} onClick={() => onMove(-1)}><ArrowUp /></Button>
      <Button variant="ghost" size="icon-sm" disabled={last} aria-label={`Descer ${label}`} onClick={() => onMove(1)}><ArrowDown /></Button>
    </span>
  );
}

export function ActiveSwitch({ active, label, onChange }: { active: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-[13px]" title={label}>
      <input type="checkbox" role="switch" className="size-4 accent-ntec" checked={active} aria-label={`${label}: ${active ? "ativo" : "inativo"}`} onChange={(e) => onChange(e.target.checked)} />
      {active ? "Ativo" : "Inativo"}
    </label>
  );
}
