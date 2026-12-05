import type { GrammaticalGender } from "@/generated/prisma/enums";
import { renderSegments, type Segment } from "./render-template";

// The message a contact gets (A3b). Pure and shared: the server computes the values it knows, the
// browser adds what the hunter types ([RAPPORT], [DIA_SUGERIDO]) and builds the final text with the
// same functions. Ported from the old app (siteProspec-o src/lib/cadencia.ts renderTemplate).
// Decisions 2026-12-05: [DOR_DO_SETOR] = the company's subsector pain, else its sector's;
// [RAPPORT] is optional (empty → its line is removed); [DIA_SUGERIDO] is typed by the hunter.

export type Values = Partial<Record<string, string | null>>;
/** Typed by the hunter in Envios; never computed. */
export const MANUAL = ["[RAPPORT]", "[DIA_SUGERIDO]"] as const;
const OPTIONAL = new Set(["[RAPPORT]"]);

const ARTICLES: Record<"na" | "a" | "da", Record<GrammaticalGender, string>> = {
  na: { MASCULINO: "no", FEMININO: "na", SEM_ARTIGO: "em" },
  a: { MASCULINO: "o", FEMININO: "a", SEM_ARTIGO: "" },
  da: { MASCULINO: "do", FEMININO: "da", SEM_ARTIGO: "de" },
};

/** "no Hospital X", "a Clínica Y", "de Acme". */
export function withArticle(kind: "na" | "a" | "da", company: string, gender: GrammaticalGender): string {
  const art = ARTICLES[kind][gender];
  return art ? `${art} ${company.trim()}` : company.trim();
}

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Drops a trailing " na/no/em/@/at/| <company>" from the job title, so the message doesn't repeat it. */
export function jobTitleWithoutCompany(jobTitle: string, company: string): string {
  const c = jobTitle.trim();
  const e = plain(company);
  if (!e) return c;
  const re = /(?: na | no | em | @ | at |\s*\|\s*)/gi;
  let best = -1;
  for (let hit = re.exec(c); hit; hit = re.exec(c)) if (plain(c.slice(hit.index + hit[0].length)) === e) best = hit.index;
  return best > 0 ? c.slice(0, best).trim() : c;
}

function localParts(timezone: string, now: Date) {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const g = (t: string) => f.find((p) => p.type === t)?.value ?? "";
  return { ymd: `${g("year")}-${g("month")}-${g("day")}`, hour: Number(g("hour")) };
}

/** "Bom dia" / "Boa tarde" / "Boa noite" at the moment the message is shown. */
export function greeting(timezone: string, now: Date): string {
  const h = localParts(timezone, now).hour;
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

/** [JANELA]: Monday–Wednesday "nos próximos dias", otherwise "nas próximas semanas". */
export function timeWindow(timezone: string, now: Date): string {
  const wd = new Date(`${localParts(timezone, now).ymd}T00:00:00.000Z`).getUTCDay();
  return wd >= 1 && wd <= 3 ? "nos próximos dias" : "nas próximas semanas";
}

export type MessageInput = {
  contact: { name: string; jobTitle: string };
  company: { name: string; gender: GrammaticalGender; pain: string | null } | null;
  hunter: { displayName: string; messageName: string | null; gender: GrammaticalGender };
  timezone: string;
  now: Date;
};

/** Every computed variable (manual ones are left out). Missing data stays null. */
export function messageValues({ contact, company, hunter, timezone, now }: MessageInput): Values {
  const fem = hunter.gender === "FEMININO";
  const co = company?.name.trim() || null;
  return {
    "[FIRST NAME]": contact.name.trim().split(/\s+/)[0] || null,
    "[EMPRESA]": co,
    "[NA_EMPRESA]": co && withArticle("na", co, company!.gender),
    "[A_EMPRESA]": co && withArticle("a", co, company!.gender),
    "[DA_EMPRESA]": co && withArticle("da", co, company!.gender),
    "[CARGO]": contact.jobTitle.trim() ? jobTitleWithoutCompany(contact.jobTitle, co ?? "") : null,
    "[DOR_DO_SETOR]": company?.pain?.trim() || null,
    "[NOME]": hunter.messageName?.trim() || hunter.displayName.trim().split(/\s+/)[0],
    "[CONSULTOR]": fem ? "consultora" : "consultor",
    "[OBRIGADO]": fem ? "obrigada" : "obrigado",
    "[SAUDACAO]": greeting(timezone, now),
    "[JANELA]": timeWindow(timezone, now),
  };
}

/** Old texts with a fixed article before [EMPRESA] get the variable that agrees with the company (old app). */
export function normalizeBody(body: string): string {
  return body
    .replace(/\bcom a \[EMPRESA\]/g, "com [A_EMPRESA]")
    .replace(/\bentre a \[EMPRESA\]/g, "entre [A_EMPRESA]")
    .replace(/\bna \[EMPRESA\]/g, "[NA_EMPRESA]")
    .replace(/\bda \[EMPRESA\]/g, "[DA_EMPRESA]");
}

/** An empty optional variable ([RAPPORT]) disappears; alone on its line, the line goes too. */
function dropEmptyOptional(body: string, values: Values): string {
  const empty = [...OPTIONAL].filter((v) => !values[v]?.trim() && body.includes(v));
  if (!empty.length) return body;
  const lines = body.split("\n").filter((l) => !empty.includes(l.trim()));
  return empty.reduce((t, v) => t.replaceAll(v, ""), lines.join("\n")).replace(/\n{3,}/g, "\n\n").trim();
}

export type Message = { text: string; segments: Segment[]; missing: string[] };

/**
 * Final message: computed values + what the hunter typed. `missing` = variables still without a
 * value (blocks copying); an empty [RAPPORT] is not missing, its line is removed.
 */
export function buildMessage(body: string, values: Values, manual: Values = {}): Message {
  const all = { ...values, ...manual };
  const source = dropEmptyOptional(normalizeBody(body), all);
  const segments = renderSegments(source, all);
  const missing = [...new Set(segments.flatMap((s) => ("variable" in s && !s.value ? [s.variable] : [])))];
  const text = segments.map((s) => ("text" in s ? s.text : s.value ?? s.variable)).join("");
  return { text, segments, missing };
}

/** Manual variables the text uses (to show their fields in Envios). */
export const manualIn = (body: string) => MANUAL.filter((v) => body.includes(v));

/** wa.me link with the text, or null without a valid phone (10+ digits; adds 55 when missing). */
export function whatsappLink(phone: string | null | undefined, text: string): string | null {
  const digits = (phone ?? "").replace(/\D+/g, "");
  if (digits.length < 10) return null;
  return `https://wa.me/${digits.startsWith("55") ? digits : `55${digits}`}?text=${encodeURIComponent(text)}`;
}
