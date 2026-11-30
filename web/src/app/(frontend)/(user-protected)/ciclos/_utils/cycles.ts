import { ddmm, isoDate } from "@/lib/date-only";

// Client-side hints for the create dialog; the DB (cycle_no_overlap) is the real check.

type Period = { code: string; startsOn: string; endsOn: string | null };

/** The first existing period whose dates overlap [start, end] (open end = forever). */
export function overlappingCycle<T extends Period>(cycles: T[], start: string, end: string | null): T | null {
  const s = start, e = end ?? "9999-12-31";
  return cycles.find((c) => {
    const cs = isoDate(c.startsOn), ce = c.endsOn ? isoDate(c.endsOn) : "9999-12-31";
    return s <= ce && cs <= e;
  }) ?? null;
}

export function overlapMessage(c: Period): string {
  const range = c.endsOn ? `${ddmm(c.startsOn)} a ${ddmm(c.endsOn)}` : `a partir de ${ddmm(c.startsOn)}`;
  return `As datas se sobrepõem ao ${c.code} (${range}).${c.endsOn ? ` Comece depois de ${ddmm(c.endsOn)}.` : ""}`;
}

export const STATUS_LABEL = { PLANNED: "Planejado", ACTIVE: "Ativo", CLOSED: "Encerrado" } as const;
export const KIND_LABEL = { CYCLE: "Ciclo", HACKATHON: "Hackathon" } as const;
