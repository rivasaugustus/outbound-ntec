import type { CommitRow, ImportPreviewRow } from "../actions/imports";

// Review step state: which rows go in, and the company/persona the hunter picked for each.

export type Choice = { selected: boolean; companyId: string | null; personaId: string | null };

/** New rows start selected with the suggested company; the others can't be imported. */
export const initialChoices = (rows: ImportPreviewRow[]): Record<string, Choice> =>
  Object.fromEntries(rows.map((r) => [r.key, { selected: r.status === "new", companyId: r.company?.id ?? null, personaId: r.persona?.id ?? null }]));

export function importCounts(rows: ImportPreviewRow[]) {
  const n = (...k: ImportPreviewRow["status"][]) => rows.filter((r) => k.includes(r.status)).length;
  return { new: n("new"), duplicate: n("duplicate"), outOfFilter: n("filtered", "noDate"), blocked: n("blocked") };
}

/**
 * Payload for "Importar": selected new rows. The persona goes only when the hunter changed it
 * (otherwise it stays "sugerida"); the company is whatever is chosen in the row ("sem empresa" = null).
 */
export function toCommitRows(rows: ImportPreviewRow[], choices: Record<string, Choice>): CommitRow[] {
  return rows
    .filter((r) => r.status === "new" && choices[r.key]?.selected)
    .map((r) => {
      const c = choices[r.key];
      return {
        name: r.name, headline: r.headline, jobTitle: r.jobTitle, connectedAt: r.connectedAt,
        companyId: c.companyId, personaId: c.personaId && c.personaId !== r.persona?.id ? c.personaId : null,
      };
    });
}

export const SAMPLE = `Foto do perfil de Leticia Moraes
Leticia Moraes
Gerente de Operações na Hospital São Lucas do Vale
Conexão feita em 26 de novembro de 2026
Enviar mensagem
Foto do perfil de Roberto Kenji
Roberto Kenji
CTO | Laticínios Serra Azul
Conexão feita em 26 de novembro de 2026
Enviar mensagem
Foto do perfil de Thiago Rocha
Thiago Rocha
Consultor independente
Conexão feita há 3 dias
Enviar mensagem`;

/** Lote (user decision 2026-12-08): contacts imported this week should be of companies prospected last week. */
export function lotNote(lot: { number: number; expected: boolean } | null): { text: string; warn: boolean } | null {
  if (!lot) return null;
  const wk = `S${String(lot.number).padStart(2, "0")}`;
  return lot.expected ? { text: `lote ${wk}`, warn: false } : { text: `lote ${wk}: o esperado é a semana passada`, warn: true };
}
