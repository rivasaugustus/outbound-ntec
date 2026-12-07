import { cellLabel, dayLabel, slotAt, slotKey, SLOT_HOURS } from "../_utils/calendario";
import type { CalendarPerson, SlotDay } from "../actions/calendario";

import { cn } from "@/lib/utils";

/** Days × hours: a free slot (hunter + at least 1 CN) is a toggle; the rest is unavailable. */
export function SlotGrid({ days, cns, picked, onToggle }: {
  days: SlotDay[]; cns: CalendarPerson[]; picked: ReadonlySet<string>; onToggle: (key: string) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-1 text-[12.5px]" aria-label="Horários livres">
        <thead>
          <tr>
            <th className="w-[96px]" />
            {SLOT_HOURS.map((h) => <th key={h} scope="col" className="font-semibold text-muted-foreground tabular-nums">{h}h</th>)}
          </tr>
        </thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.ymd}>
              <th scope="row" className="pr-2 text-left font-semibold whitespace-nowrap text-heading">{dayLabel(d.ymd)}</th>
              {SLOT_HOURS.map((h) => {
                const slot = slotAt(d, h);
                const key = slotKey(d.ymd, h);
                const label = cellLabel(d.ymd, h, slot, cns);
                if (!slot) return <td key={h} title={label} className="h-8 rounded-md bg-well"><span className="sr-only">{label}</span></td>;
                const on = picked.has(key);
                return (
                  <td key={h} className="h-8 p-0">
                    <button
                      type="button"
                      aria-pressed={on}
                      aria-label={label}
                      title={label}
                      onClick={() => onToggle(key)}
                      className={cn(
                        "size-full min-w-9 cursor-pointer rounded-md font-semibold tabular-nums transition-colors",
                        on ? "bg-ntec text-white" : "bg-ok-soft text-ok hover:bg-[rgba(124,203,149,.26)]"
                      )}
                    >
                      {slot.cns.length}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-muted-foreground">O número é quantos CNs estão livres no horário. Clique para escolher os horários que vão no texto.</p>
    </div>
  );
}
