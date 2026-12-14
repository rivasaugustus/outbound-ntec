import type { CommitRow, ImportPreviewRow } from "../actions/imports";

// Review step state: which rows go in, and the company/persona the hunter picked for each.

export type Choice = { selected: boolean; companyId: string | null; personaId: string | null };

/** Rows the hunter can import: new ones and undated ones (no date ≠ out of the filter; shown as "Sem data"). */
export const isImportable = (s: ImportPreviewRow["status"]) => s === "new" || s === "noDate";

/** Importable rows start selected with the suggested company; the others can't be imported. */
export const initialChoices = (rows: ImportPreviewRow[]): Record<string, Choice> =>
  Object.fromEntries(rows.map((r) => [r.key, { selected: isImportable(r.status), companyId: r.company?.id ?? null, personaId: r.persona?.id ?? null }]));

export function importCounts(rows: ImportPreviewRow[]) {
  const n = (...k: ImportPreviewRow["status"][]) => rows.filter((r) => k.includes(r.status)).length;
  return { new: n("new", "noDate"), duplicate: n("duplicate"), outOfFilter: n("filtered"), blocked: n("blocked") };
}

/**
 * Payload for "Importar": selected importable rows. The persona goes only when the hunter changed it
 * (otherwise it stays "sugerida"); the company is whatever is chosen in the row ("sem empresa" = null).
 */
export function toCommitRows(rows: ImportPreviewRow[], choices: Record<string, Choice>): CommitRow[] {
  return rows
    .filter((r) => isImportable(r.status) && choices[r.key]?.selected)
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
Conexão desde 26 de novembro de 2026
Enviar mensagem
Foto do perfil de Roberto Kenji
Roberto Kenji
CTO | Laticínios Serra Azul
Conexão desde 26 de novembro de 2026
Enviar mensagem
Foto do perfil de Thiago Rocha
Thiago Rocha
Consultor independente
Conexão desde 10 de dezembro de 2026
Enviar mensagem`;

/** Lote (user decision 2026-12-08): contacts imported this week should be of companies prospected last week. */
export function lotNote(lot: { number: number; expected: boolean } | null): { text: string; warn: boolean } | null {
  if (!lot) return null;
  const wk = `S${String(lot.number).padStart(2, "0")}`;
  return lot.expected ? { text: `lote ${wk}`, warn: false } : { text: `lote ${wk}: o esperado é a semana passada`, warn: true };
}
