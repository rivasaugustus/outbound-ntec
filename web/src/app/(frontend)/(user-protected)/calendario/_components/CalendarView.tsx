'use client';

import { useState } from "react";
import { calendarIssue, cnsWithoutCalendar, namesText, pickedText, slotCount } from "../_utils/calendario";
import type { Availability } from "../actions/calendario";

import { CalendarClock, CircleAlert } from "lucide-react";
import { Banner, EmptyState, Panel } from "@/components/app/ui";
import { ddmm } from "@/lib/date-only";
import { CnStrip } from "./CnStrip";
import { CopyBox } from "./CopyBox";
import { SlotGrid } from "./SlotGrid";

/** Crossed calendars of one hunter: who could be read, the free slots and the text to copy. */
export function CalendarView({ a, own, onCopy }: { a: Availability; own: boolean; onCopy: (text: string) => void }) {
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const toggle = (k: string) => setPicked((p) => { const n = new Set(p); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const issue = calendarIssue(a, own);
  const missing = cnsWithoutCalendar(a);
  const text = picked.size ? pickedText(a.days, picked) : a.text;

  return (
    <>
      <Panel title="Agendas" description={`Livre = ${own ? "você" : a.hunter.name.split(" ")[0]} e pelo menos 1 CN do ciclo, de ${ddmm(a.from)} a ${ddmm(a.to)}, das 8h às 18h.`}>
        <CnStrip hunter={a.hunter} cns={a.cns} />
        {!issue && missing.length > 0 && (
          <p className="mt-3 text-xs text-muted-foreground">{namesText(missing)} ainda não {missing.length === 1 ? "liberou" : "liberaram"} a agenda: conta como ocupado até sair e entrar de novo.</p>
        )}
      </Panel>
      {issue ? <Banner icon={<CircleAlert />}>{issue}</Banner>
        : slotCount(a.days) === 0 ? <EmptyState icon={CalendarClock} title="Nenhum horário livre" text="Nos próximos 10 dias úteis não há hora cheia em que você e algum CN estejam livres ao mesmo tempo." />
        : (
          <>
            <Panel title="Horários livres" description="Blocos de 1 hora. Os horários que já começaram não aparecem.">
              <SlotGrid days={a.days} cns={a.cns} picked={picked} onToggle={toggle} />
            </Panel>
            <Panel title="Texto para a mensagem">
              <CopyBox text={text} chosen={picked.size} onCopy={() => onCopy(text)} onClear={() => setPicked(new Set())} />
            </Panel>
          </>
        )}
    </>
  );
}
