'use client';

import { useState } from "react";
import toast from "react-hot-toast";
import { useAvailability, useCyclePeople } from "./actions/calendario";
import { hunterOptions, slotCount } from "./_utils/calendario";

import { CalendarClock } from "lucide-react";
import { EmptyState, Field, ErrorState, LoadingState, Select, Stat } from "@/components/app/ui";
import { PageHeader } from "@/components/app/shell/PageHeader";
import { useApp } from "@/components/app/shell/AppContext";
import { CalendarView } from "./_components";

const LEADERS = ["CN", "LO", "GC"];

// Calendário (B7, on A6): the crossed calendars of the hunter and the active cycle's CNs, the free
// 1-hour slots and "copiar horários disponíveis" for [DIA_SUGERIDO]. Leadership picks a hunter.
export default function CalendarioPage() {
  const { me, period } = useApp();
  const leader = me.isAdmin || me.roles.some((r) => LEADERS.includes(r));
  const prospects = me.roles.includes("HUNTER") || me.roles.includes("INGRESSANTE");
  const people = useCyclePeople((leader && period.cycle?.id) || null);
  const hunters = hunterOptions(people.data ?? []);
  const [chosen, setChosen] = useState<string | null>(null);
  // a hunter sees their own; leadership sees the chosen hunter (their own first, if they also prospect)
  const memberId = !leader ? undefined : chosen ?? (prospects ? undefined : hunters[0]?.id ?? null);
  const own = memberId === undefined;
  const a = useAvailability(memberId);

  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); toast.success("Horários copiados."); }
    catch { toast.error("Não deu para copiar aqui. Selecione o texto e copie."); }
  };

  return (
    <>
      <PageHeader
        title="Calendário"
        sub="Horários para a AT em que o hunter e pelo menos 1 CN estão livres, nos próximos 10 dias úteis."
        stats={a.data && a.data.hunter.calendar && <Stat value={slotCount(a.data.days)} label="horários livres" emphasis="lead" />}
        actions={leader && hunters.length > 0 && (
          <Field label="Hunter" htmlFor="cal-hunter">
            <Select id="cal-hunter" value={memberId ?? ""} onChange={(e) => setChosen(e.target.value || null)} className="min-w-[200px]">
              {prospects && <option value="">Eu</option>}
              {hunters.map((h) => <option key={h.id} value={h.id}>{h.displayName}</option>)}
            </Select>
          </Field>
        )}
      />
      {memberId === null ? (people.data || !period.cycle
        ? <EmptyState icon={CalendarClock} title="Nenhum hunter no ciclo" text="Cadastre os hunters do ciclo ativo em Pessoas e papéis." />
        : <LoadingState rows={4} />)
        : a.error ? <ErrorState onRetry={() => a.mutate()} />
        : !a.data ? <LoadingState rows={6} />
        : <CalendarView key={a.data.hunter.memberId} a={a.data} own={own} onCopy={copy} />}
    </>
  );
}
