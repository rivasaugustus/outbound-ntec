// LinkedIn "Conexões" page parser, ported from the old app (siteProspec-o src/lib/cadencia.ts) with
// its test cases. Reads the text copied with Ctrl+A/Ctrl+C (pt-BR or English) into name, headline
// and connection date. Only accepted connections are on that page (B7).

export type ParsedContact = {
  name: string;
  headline: string;
  /** yyyy-mm-dd, or null when the page didn't show a date. */
  connectedAt: string | null;
};

const MONTHS_PT = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** Hoje (yyyy-mm-dd) no fuso de São Paulo. */
function todaySP(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

function shiftISO(iso: string, days: number, months = 0): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1 + months, d! - days));
  return dt.toISOString().slice(0, 10);
}

const MONTHS_EN = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];

function monthIndex(raw: string): number {
  const s = raw
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\./g, "")
    .slice(0, 3);
  const pt = MONTHS_PT.map((m) =>
    m
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .slice(0, 3),
  );
  let i = pt.indexOf(s);
  if (i < 0) i = MONTHS_EN.indexOf(s);
  return i;
}

function iso(y: number, mIdx: number, d: number): string | null {
  if (mIdx < 0 || d < 1 || d > 31 || y < 2000 || y > 2100) return null;
  return `${y}-${String(mIdx + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/**
 * Linha de data de conexão (pt-BR ou inglês). "Conexão desde …" é o formato do LinkedIn desde
 * ~2026-12-03; "Conexão feita …" o anterior.
 */
export function isConnectionDateLine(line: string): boolean {
  return /^(conex(ã|a)o (feita|desde)|connected\b)/i.test(line.trim());
}

/**
 * Converte a linha de data do LinkedIn em yyyy-mm-dd. Aceita:
 * "Conexão feita em 28 de setembro de 2026", "Conexão desde 3 de dezembro de 2026", "... 28 de set. de 2026",
 * "Conexão feita há 2 dias / 1 semana / 3 horas / 1 mês", "Conexão feita hoje/ontem",
 * "Connected on September 28, 2026", "Connected 2 days ago".
 */
export function parseConnectionDate(line: string, now: Date = new Date()): string | null {
  const l = line.toLowerCase();
  // Absoluta pt-BR: 28 de setembro de 2026 / 28 de set. de 2026
  let m = l.match(/(\d{1,2})\s+de\s+([a-zà-ú]+)\.?\s+de\s+(\d{4})/i);
  if (m) return iso(Number(m[3]), monthIndex(m[2]!), Number(m[1]));
  // Absoluta inglês: September 28, 2026 / Sep 28, 2026
  m = l.match(/([a-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})/i);
  if (m && monthIndex(m[1]!) >= 0) return iso(Number(m[3]), monthIndex(m[1]!), Number(m[2]));
  // Absoluta numérica: 28/09/2026
  m = l.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return iso(Number(m[3]), Number(m[2]) - 1, Number(m[1]));

  const today = todaySP(now);
  if (/\b(hoje|today|agora|now)\b/.test(l)) return today;
  if (/\b(ontem|yesterday)\b/.test(l)) return shiftISO(today, 1);
  // Relativa: há 2 dias / 2 days ago / há uma semana
  m = l.match(
    /(\d+|um|uma|a|an)\s+(minuto|minute|hora|hour|dia|day|semana|week|m[eê]s|meses|month|ano|year)/,
  );
  if (m) {
    const n = /^\d+$/.test(m[1]!) ? Number(m[1]) : 1;
    const unit = m[2]!;
    if (/^(minuto|minute|hora|hour)/.test(unit)) return today;
    if (/^(dia|day)/.test(unit)) return shiftISO(today, n);
    if (/^(semana|week)/.test(unit)) return shiftISO(today, n * 7);
    if (/^(m[eê]s|meses|month)/.test(unit)) return shiftISO(today, 0, -n);
    if (/^(ano|year)/.test(unit)) return shiftISO(today, 0, -12 * n);
  }
  return null;
}

export function cleanName(raw: string): string {
  let name = raw.replace(/\s+/g, " ").trim();
  const comma = name.indexOf(",");
  if (comma > 0) name = name.slice(0, comma);
  const suffix = name.search(/ [-|] /);
  if (suffix > 0) name = name.slice(0, suffix);
  name = name.replace(/\s*\([^()]*\)?\s*$/, "");
  return normalizarNome(name.trim());
}

const PARTICULAS = new Set([
  "de",
  "da",
  "do",
  "das",
  "dos",
  "e",
  "van",
  "von",
  "der",
  "den",
  "du",
  "del",
  "della",
  "y",
]);

const lowerBR = (s: string) => s.toLocaleLowerCase("pt-BR");
const upperBR = (s: string) => s.toLocaleUpperCase("pt-BR");

/** Maiúscula na primeira LETRA (ignora pontuação inicial, ex.: "(PMP" → "(Pmp"). */
function capitalizar(s: string): string {
  const lower = lowerBR(s);
  const i = lower.search(/\p{L}/u);
  if (i < 0) return lower;
  return lower.slice(0, i) + upperBR(lower.charAt(i)) + lower.slice(i + 1);
}

function normalizarParte(p: string): string {
  if (p !== lowerBR(p) && p !== upperBR(p)) return p; // caixa mista (McDonald)
  const segs = p.split(/(['’])/);
  let out = capitalizar(segs[0]!);
  for (let i = 1; i < segs.length; i += 2) {
    const before = (segs[i - 1] ?? "").replace(/[^\p{L}]/gu, "");
    const next = segs[i + 1] ?? "";
    out +=
      segs[i]! + (before.length >= 1 && before.length <= 2 ? capitalizar(next) : lowerBR(next));
  }
  return out;
}

/** Normaliza a caixa de um nome de pessoa (não usar em empresa). */
export function normalizarNome(nome: string): string {
  const trimmed = nome.trim();
  const nomeTodoMaiusculo = trimmed === upperBR(trimmed);
  return trimmed
    .split(/\s+/)
    .filter(Boolean)
    .map((w, i) => {
      if (i > 0 && PARTICULAS.has(lowerBR(w))) return lowerBR(w);
      const letras = w.replace(/[^\p{L}]/gu, "");
      if (
        !nomeTodoMaiusculo &&
        letras.length >= 2 &&
        letras.length <= 4 &&
        letras === upperBR(letras) &&
        letras !== lowerBR(letras)
      )
        return w; // sigla (MBA, PCD)
      return w
        .split(/(-)/)
        .map((part) => (part === "-" ? part : normalizarParte(part)))
        .join("");
    })
    .join(" ");
}

const PHOTO_RE =
  /^(foto do perfil de|foto de perfil de|profile picture of|profile photo of|foto de)\s+/i;
const PHOTO_SUFFIX_RE = /['’]s? profile (picture|photo)$/i;

/** Extrai X de "Foto de perfil de X", "Profile picture of X" ou "X's profile picture". */
function photoNameOf(line: string): string | null {
  const pre = line.match(PHOTO_RE);
  if (pre) return line.slice(pre[0].length).trim();
  const suf = line.match(PHOTO_SUFFIX_RE);
  if (suf) return line.slice(0, suf.index).trim();
  const acc = line.match(/^acessar perfil de\s+/i);
  if (acc)
    return line
      .slice(acc[0].length)
      .replace(/\s*a [úu]ltima atividade.*$/i, "")
      .trim();
  return null;
}

/** Nome que claramente não é contato (lixo de interface do LinkedIn). */
export function isJunkName(name: string): boolean {
  return /foto d[eo] perfil|profile picture|^classificar por|^por:$/i.test(name.trim());
}

/** Botões e textos de interface do LinkedIn que nunca são dados do contato. */
const NOISE_RE = new RegExp(
  [
    "^(enviar )?mensagem$",
    "^enviar mensagem\\b",
    "^message$",
    "^send message\\b",
    "^enviar inmail$",
    "^mais( ações| opções)?$",
    "^more( actions)?$",
    "^remover conex(ã|a)o$",
    "^remove connection$",
    "^classificar por",
    "^por:$",
    "^salvar no sales navigator",
    "^sort by",
    "^adicionados recentemente",
    "^recently added",
    "^(pesquisar|search)( |$)",
    "^pular para",
    "^skip to",
    "^(início|minha rede|vagas|notificações|eu|para negócios|home|my network|jobs|messaging|notifications)$",
    "^gerenciar (minha rede|contatos)",
    "^[\\d.,]+\\s+(conex(õ|o)es|connections)$",
    "^status (está|is) ",
    "^\\d+\\s+notifica",
    "^--$",
  ].join("|"),
  "i",
);

function isNoise(line: string): boolean {
  return NOISE_RE.test(line);
}

/**
 * Lê o texto copiado da página de conexões do LinkedIn (com ou sem Ctrl+A).
 * Cada contato termina na linha "Conexão feita ..."; o nome vem da linha
 * "Foto do perfil de X" (quando existe) ou das duas linhas antes da data.
 * Se o texto não tiver linhas de data, separa pelos botões/fotos de perfil.
 */
export function parseLinkedInConnections(text: string, now: Date = new Date()): ParsedContact[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => l.length > 0);

  const out: ParsedContact[] = [];
  const hasDates = lines.some(isConnectionDateLine);

  // Cada bloco: linhas de informação (sem ruído) + nome da foto, se houver.
  let info: string[] = [];
  let photoName: string | null = null;

  const build = (dateLine: string | null): void => {
    let name = "";
    let headline = "";
    if (photoName) {
      name = cleanName(photoName);
      const target = contactKey(name, "");
      const idx = info.findIndex((l) => contactKey(cleanName(l), "") === target);
      const after = idx >= 0 ? info.slice(idx + 1) : info;
      headline = after[0] ?? "";
    } else if (hasDates) {
      // Sem foto: as duas últimas linhas antes da data (ignora cabeçalho da página).
      if (info.length >= 2) {
        name = cleanName(info[info.length - 2]!);
        headline = info[info.length - 1]!;
      } else {
        name = cleanName(info[0] ?? "");
      }
    } else {
      name = cleanName(info[0] ?? "");
      headline = info[1] ?? "";
    }
    info = [];
    photoName = null;
    if (!name || isNoise(name) || isJunkName(name)) return;
    out.push({
      name,
      headline: headline.trim(),
      connectedAt: dateLine ? parseConnectionDate(dateLine, now) : null,
    });
  };

  for (const line of lines) {
    const photo = photoNameOf(line);
    if (photo !== null) {
      // "Acessar perfil de X" logo após a foto do mesmo contato: só ignora.
      if (/^acessar perfil de/i.test(line) && photoName) continue;
      // Nova foto antes de fechar o bloco anterior: contato sem data.
      if (photoName) build(null);
      else info = []; // descarta cabeçalho/sobras antes do contato
      photoName = photo;
      continue;
    }
    if (isConnectionDateLine(line)) {
      build(line);
      continue;
    }
    if (isNoise(line)) {
      // Sem datas no texto, o botão de mensagem fecha o contato.
      if (!hasDates && /mensagem|message/i.test(line) && (info.length || photoName)) build(null);
      continue;
    }
    info.push(line);
  }
  if (!hasDates && (info.length || photoName)) build(null);
  else if (photoName) build(null);
  return out;
}


/** Identity of a pasted connection for "already imported" checks (old `normalizeKey`): name|headline. */
export function contactKey(name: string, headline: string): string {
  const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  return `${norm(name)}|${norm(headline)}`;
}

/** Job title prefilled from the headline: text before the first "|", " @ ", " at ", " - ", " na ", " no " (old). */
export function jobTitleFromHeadline(headline: string): string {
  const m = headline.match(/\s*\|\s*| @ | at | - | – | na | no /i);
  const cut = m && m.index !== undefined ? headline.slice(0, m.index).trim() : headline.trim();
  return cut || headline.trim();
}

const semAcento = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Drops " na/no/em/@/at/| <company>" from the end of a job title so messages don't repeat it (old). */
export function jobTitleWithoutCompany(jobTitle: string, company: string): string {
  const c = jobTitle.trim();
  const e = semAcento(company);
  if (!e) return c;
  const re = /(?: na | no | em | @ | at |\s*\|\s*)/gi;
  let hit: RegExpExecArray | null;
  let best = -1;
  while ((hit = re.exec(c))) {
    if (semAcento(c.slice(hit.index + hit[0].length)) === e) best = hit.index;
  }
  return best > 0 ? c.slice(0, best).trim() : c;
}

/** `contact.nameKey`: the person's name without accents, case or extra spaces (B6 reuse by name + company). */
export const personNameKey = (name: string) =>
  name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
