import type { DueResumption } from "../actions/resumptions";

// Pure helpers of Retomadas (B4b).

/** Badge text: "Retomar hoje" or "Retomar: atrasada 3 dias" (old app). */
export const lateLabel = (lateDays: number) =>
  lateDays <= 0 ? "Retomar hoje" : `Retomar: atrasada ${lateDays} ${lateDays === 1 ? "dia" : "dias"}`;

/** Header numbers: due today or before, and how many are late. */
export const resumptionStats = (items: Pick<DueResumption, "lateDays">[]) => ({ total: items.length, late: items.filter((r) => r.lateDays > 0).length });

const first = (name: string) => name.trim().split(/\s+/)[0];
/** Toast after "Recomeçar cadência". */
export const restartMessage = (name: string, round: number, firstStep: string | null) =>
  `${first(name)} recomeçou a cadência (rodada ${round}).${firstStep ? ` ${firstStep} entra na fila hoje.` : ""}`;
export const closeMessage = (name: string) => `Abordagem de ${first(name)} encerrada.`;

/** Error of "Trocar a data", or null. */
export function rescheduleError(date: string, today: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return "Escolha a nova data.";
  return date < today ? "A nova data não pode ser antes de hoje." : null;
}
