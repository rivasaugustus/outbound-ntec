import type { CalendarPerson } from "../actions/calendario";

import { CalendarCheck, CalendarX } from "lucide-react";
import { Avatar } from "@/components/app/Avatar";
import { cn } from "@/lib/utils";

/** The hunter and the active cycle's CNs, with whether their calendar could be read. */
export function CnStrip({ hunter, cns }: { hunter: CalendarPerson; cns: CalendarPerson[] }) {
  const people = [{ ...hunter, role: "Hunter" }, ...cns.map((c) => ({ ...c, role: "CN" }))];
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Agendas cruzadas">
      {people.map((p) => (
        <li key={p.memberId} className={cn("flex items-center gap-2 rounded-card border border-raised-border bg-raised px-2.5 py-1.5 text-[13px]", !p.calendar && "opacity-80")}>
          <Avatar memberId={p.memberId} name={p.name} />
          <span className="leading-4">
            <b className="block text-heading">{p.name}</b>
            <span className={cn("flex items-center gap-1 text-xs", p.calendar ? "text-ok" : "text-warn-text")}>
              {p.calendar ? <CalendarCheck className="size-3" aria-hidden /> : <CalendarX className="size-3" aria-hidden />}
              {p.role} · {p.calendar ? "agenda liberada" : "sem agenda (conta como ocupado)"}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}
