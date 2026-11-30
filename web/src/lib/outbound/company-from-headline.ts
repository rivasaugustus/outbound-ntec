import type { GrammaticalGender } from "@/generated/prisma/enums";

// Company named in a LinkedIn headline, ported from the old app (enriquecimento.ts, with its tests).
// Conservative: when in doubt it returns null and the hunter fills it in.

export type CompanyGuess = { name: string; gender: GrammaticalGender };

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Conector antes do nome da empresa e a concordância que ele revela. */
const CONNECTORS: { re: RegExp; gender: GrammaticalGender }[] = [
  { re: /\s@\s*|^@\s*|(?<=\S)@(?=\S)/g, gender: "FEMININO" },
  { re: /\s+at\s+/gi, gender: "FEMININO" },
  { re: /\s+na\s+/gi, gender: "FEMININO" },
  { re: /\s+no\s+/gi, gender: "MASCULINO" },
  { re: /\s+da\s+/gi, gender: "FEMININO" },
  { re: /\s+do\s+/gi, gender: "MASCULINO" },
];

/** Palavras que, logo após o conector, indicam que não vem um nome de empresa. */
const NOT_COMPANY = new Set(
  [
    "area",
    "areas",
    "setor",
    "time",
    "equipe",
    "empresa",
    "empresas",
    "departamento",
    "diretoria",
    "gerencia",
    "coordenacao",
    "divisao",
    "nucleo",
    "unidade",
    "mercado",
    "industria",
    "segmento",
    "ramo",
    "regiao",
    "brasil",
    "america",
    "latam",
    "linkedin",
    "momento",
    "busca",
    "procura",
    "transicao",
    "aberto",
    "aberta",
    "projeto",
    "projetos",
    "cliente",
    "clientes",
    "startup",
    "startups",
    "universidade",
    "faculdade",
    "escola",
    "graduacao",
    "pos",
    "mestrado",
    "doutorado",
    "my",
    "the",
    "a",
    "o",
    "os",
    "as",
    "um",
    "uma",
    "minha",
    "meu",
    "nossa",
    "nosso",
    "sua",
    "seu",
  ].map(fold),
);

/** Trecho que nunca traz o empregador atual (ex.: "Ex-Ambev", "Aberto a oportunidades"). */
const SKIP_SEGMENT =
  /^(ex[\s-]|former\b|aberto|aberta|open to|em busca|buscando|procurando|freelancer|freela\b|autonom|estudante|student)/i;

/** Corta o nome da empresa no próximo separador, vírgula, parêntese, " e " ou outro conector. */
const NAME_END = /\s+[-–—]\s+|[,;()/]|\s+e\s+|\s+(?:na|no|em|at|@)\s+/i;

const MAX_WORDS = 5;
const MAX_LEN = 40;

function cleanCompanyName(raw: string): string | null {
  const cut = raw.split(NAME_END)[0] ?? "";
  const name = cut
    .replace(/[\p{Extended_Pictographic}️]/gu, "")
    .replace(/[.:!?\s]+$/u, "")
    .replace(/\s+/g, " ")
    .trim();
  if (name.length < 2 || name.length > MAX_LEN) return null;
  const words = name.split(" ");
  if (words.length > MAX_WORDS) return null;
  if (NOT_COMPANY.has(fold(words[0]!))) return null;
  // Nome próprio: tem maiúscula ou número (aceita "iFood", "99"; recusa "vendas e marketing").
  if (!/[\p{Lu}\d]/u.test(name)) return null;
  return name;
}

/**
 * Empresa citada no headline: o nome depois de "@", "at", "na", "no", "da" ou "do"
 * (ex.: "Gerente Comercial na Ambev | Ex-Coca-Cola" → Ambev, feminino).
 * Ignora trechos de empregador antigo e retorna null quando não há nome claro.
 */
export function companyFromHeadline(headline: string): CompanyGuess | null {
  const segments = headline.split(/\s*[|•·;]\s*/);
  for (const seg of segments) {
    const s = seg.trim();
    if (!s || SKIP_SEGMENT.test(s)) continue;
    let best: { index: number; guess: CompanyGuess } | null = null;
    for (const { re, gender } of CONNECTORS) {
      re.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = re.exec(s))) {
        if (best && m.index >= best.index) break;
        const name = cleanCompanyName(s.slice(m.index + m[0].length));
        if (name) {
          best = { index: m.index, guess: { name, gender } };
          break;
        }
        if (m[0].length === 0) re.lastIndex++;
      }
    }
    if (best) return best.guess;
  }
  return null;
}

