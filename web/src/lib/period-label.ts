// Header label for the current period: "Ciclo 26.2 · S08 · 24/11 a 28/11".

export type PeriodView = {
  cycle: { id?: string; code: string; kind: string; status: string } | null;
  week: { id?: string; number: number; startsOn: string; endsOn: string; companyTarget?: number | null; atTarget?: number | null } | null;
};

const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

export const weekCode = (n: number) => `S${String(n).padStart(2, "0")}`;

export function periodLabel({ cycle, week }: PeriodView): string {
  if (!cycle) return "Sem ciclo ativo";
  const name = cycle.kind === "HACKATHON" ? `Hackathon ${cycle.code}` : `Ciclo ${cycle.code}`;
  const closed = cycle.status === "CLOSED" ? " (encerrado)" : cycle.status === "PLANNED" ? " (planejado)" : "";
  if (!week) return `${name}${closed} · sem semanas`;
  return `${name}${closed} · ${weekCode(week.number)} · ${ddmm(week.startsOn)} a ${ddmm(week.endsOn)}`;
}
