import { resolveTemplate } from "@/lib/outbound/templates";

// "Quais combinações têm texto próprio": columns for the chosen sector/subsector/persona, and the
// state of each step × column (own text, inherited from a more general one, or no text at all).

export type Column = { key: string; label: string; sectorId: string | null; personaId: string | null; contact: { sectorId: string | null; subsectorId: string | null; personaId: string | null } };
type Named = { id: string; name: string } | null;

export function matrixColumns(sector: Named, subsector: Named, persona: { id: string; label: string } | null): Column[] {
  const none = { sectorId: null, subsectorId: null, personaId: null };
  const cols: Column[] = [{ key: "default", label: "Padrão", sectorId: null, personaId: null, contact: none }];
  if (persona) cols.push({ key: "persona", label: persona.label, sectorId: null, personaId: persona.id, contact: { ...none, personaId: persona.id } });
  if (sector) {
    cols.push({ key: "sector", label: sector.name, sectorId: sector.id, personaId: null, contact: { ...none, sectorId: sector.id } });
    if (persona) cols.push({ key: "sector+persona", label: `${sector.name} + ${persona.label}`, sectorId: sector.id, personaId: persona.id, contact: { sectorId: sector.id, subsectorId: null, personaId: persona.id } });
    if (subsector) {
      cols.push({ key: "sub", label: `${sector.name} › ${subsector.name}`, sectorId: subsector.id, personaId: null, contact: { sectorId: sector.id, subsectorId: subsector.id, personaId: null } });
      if (persona) cols.push({ key: "sub+persona", label: `${subsector.name} + ${persona.label}`, sectorId: subsector.id, personaId: persona.id, contact: { sectorId: sector.id, subsectorId: subsector.id, personaId: persona.id } });
    }
  }
  return cols;
}

type T = { id: string; step: number; sectorId: string | null; personaId: string | null; experimentVariantId: string | null };
export type CellState = "own" | "inherited" | "empty";

/** The column's own active text for a step (no A/B variant), if any. */
export const ownTemplate = <X extends T>(templates: X[], step: number, col: Column): X | undefined =>
  templates.find((t) => t.step === step && !t.experimentVariantId && t.sectorId === col.sectorId && t.personaId === col.personaId);

export function cellState(templates: T[], step: number, col: Column): CellState {
  if (ownTemplate(templates, step, col)) return "own";
  const inherited = resolveTemplate(templates.filter((t) => t.step === step && !t.experimentVariantId), { ...col.contact, experimentVariantId: null });
  return inherited ? "inherited" : "empty";
}

/** The text a cell shows when it has none of its own (what it inherits). */
export const inheritedTemplate = <X extends T>(templates: X[], step: number, col: Column): X | null =>
  resolveTemplate(templates.filter((t) => t.step === step && !t.experimentVariantId), { ...col.contact, experimentVariantId: null });
