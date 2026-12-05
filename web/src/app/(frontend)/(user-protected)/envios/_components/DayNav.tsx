'use client';

import { ChevronLeft, ChevronRight } from "lucide-react";
import { dayNav } from "../_utils/envios";
import { Button } from "@/components/ui/button";

/** Previous day / Hoje / next day + a date picker. Days come from the server's today. */
export function DayNav({ today, date, onChange }: { today: string; date: string; onChange: (ymd: string | null) => void }) {
  const n = dayNav(today, date);
  const go = (ymd: string) => onChange(ymd === today ? null : ymd);
  return (
    <div className="flex items-center gap-2">
      <div className="inline-flex items-center gap-0.5 rounded-full border border-line p-[3px]">
        <Button variant="ghost" size="icon-sm" aria-label="Dia anterior" onClick={() => go(n.prev)}><ChevronLeft /></Button>
        <Button variant={n.isToday ? "secondary" : "ghost"} size="sm" onClick={() => onChange(null)}>Hoje</Button>
        <Button variant="ghost" size="icon-sm" aria-label="Próximo dia" onClick={() => go(n.next)}><ChevronRight /></Button>
      </div>
      <input type="date" aria-label="Escolher data" value={date} onChange={(e) => e.target.value && go(e.target.value)}
        className="h-[30px] w-[150px] rounded-full border border-line bg-transparent px-3 text-[13px] text-heading" />
    </div>
  );
}
