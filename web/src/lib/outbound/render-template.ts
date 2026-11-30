// Message variables ([FIRST NAME], [EMPRESA]…) from the old app. The editor previews with a sample
// contact; the daily queue (A3) fills real values and blocks sending when one is missing.

export const VARIABLES = [
  "[FIRST NAME]", "[EMPRESA]", "[NA_EMPRESA]", "[A_EMPRESA]", "[DA_EMPRESA]", "[CARGO]", "[DOR_DO_SETOR]",
  "[NOME]", "[CONSULTOR]", "[OBRIGADO]", "[JANELA]", "[SAUDACAO]", "[DIA_SUGERIDO]", "[RAPPORT]",
] as const;

export type Segment = { text: string } | { variable: string; value: string | null };

const VAR = /\[[A-Z_ ]+\]/g;

/** Splits a text into plain parts and variables (with their value, or null when missing). */
export function renderSegments(body: string, values: Partial<Record<string, string | null>>): Segment[] {
  const out: Segment[] = [];
  let last = 0;
  for (const m of body.matchAll(VAR)) {
    if (m.index! > last) out.push({ text: body.slice(last, m.index) });
    const v = values[m[0]];
    out.push({ variable: m[0], value: v ? v : null });
    last = m.index! + m[0].length;
  }
  if (last < body.length) out.push({ text: body.slice(last) });
  return out;
}

/** Final text; missing variables stay as "[VAR]". */
export const renderText = (body: string, values: Partial<Record<string, string | null>>) =>
  renderSegments(body, values).map((s) => ("text" in s ? s.text : s.value ?? s.variable)).join("");

/** Variables used in a text that have no value. */
export const missingVariables = (body: string, values: Partial<Record<string, string | null>>) =>
  [...new Set(renderSegments(body, values).flatMap((s) => ("variable" in s && !s.value ? [s.variable] : [])))];

/** Sample contact for previews (prototype: Marina Coelho, Hospital Santa Aurora). */
export function sampleValues(hunterName: string, gender: "MASCULINO" | "FEMININO" | "SEM_ARTIGO" = "SEM_ARTIGO"): Record<string, string> {
  const f = gender === "FEMININO";
  return {
    "[FIRST NAME]": "Marina", "[EMPRESA]": "Hospital Santa Aurora", "[NA_EMPRESA]": "no Hospital Santa Aurora",
    "[A_EMPRESA]": "o Hospital Santa Aurora", "[DA_EMPRESA]": "do Hospital Santa Aurora", "[CARGO]": "gerente de operações",
    "[DOR_DO_SETOR]": "a fila de atendimento que cresce sem previsibilidade",
    "[NOME]": hunterName.split(" ")[0] || "Ana", "[CONSULTOR]": f ? "consultora" : "consultor", "[OBRIGADO]": f ? "obrigada" : "obrigado",
    "[JANELA]": "esta semana", "[SAUDACAO]": "Bom dia", "[DIA_SUGERIDO]": "terça-feira (02/12)",
    "[RAPPORT]": "Acompanho o trabalho do Hospital Santa Aurora em saúde e achei muito interessante.",
  };
}
