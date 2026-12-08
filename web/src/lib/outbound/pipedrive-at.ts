import { atTask, isoFromPipedrive, type PdActivity } from "./pipedrive";
import { isOutboundCard, optionId, type MirrorConfig, type PdCard } from "./pipedrive-mirror";
import { canalDaSkill, dataHoraDaSkill, type PedidoMarcar, type TasksDoCard } from "./ats-skill";

// ATs registered from Pipedrive itself (plan 003): the criar-card skill can't reach /api/public/ats,
// so the platform reads the card (deal, person, organization, notes, tasks) and builds the same
// `marcar` the skill would send. Pure rules only; the server fetches and writes. Everything that
// comes from a person's text (notes, subjects) is parsed as data, never evaluated.

/** Card with what v2 adds to PdCard here. */
export type PdAtDeal = PdCard & { owner_id?: number | null };
export type PdNote = { id: number; content?: string | null; add_time?: string | null; active_flag?: boolean | null };
export type PdPerson = { id: number; name?: string | null; custom_fields?: Record<string, unknown> | null };
export type PdOrg = { id: number; name?: string | null };

export type AtSyncConfig = MirrorConfig & {
  /** Stage "AT Diag. Agendada". */
  atStageId: number;
  suborigemField: string | null;
  /** Suborigem option id → skill channel code (linkedin, email, whatsapp, coldcall, instagram). */
  suborigemChannels: Readonly<Record<number, string>>;
  sectorField: string | null;
  /** YYYY-MM-DD: cards added before it never become ATs here. null = automatic registration off. */
  autoSince: string | null;
};

export type CnCandidate = { id: string; login: string | null; email: string; pipedriveUserId: number | null };

// ---------------------------------------------------------------------------------------------
// Text

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

/** Note HTML → plain text: <br>, </p>, </div> and </li> become line breaks; tags are dropped, entities decoded. */
export function htmlToText(html: string | null | undefined): string {
  if (!html) return "";
  return html
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/\s*(p|div|li|h[1-6])\s*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (m, e: string) => {
      if (e[0] === "#") {
        const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
      }
      return ENTITIES[e.toLowerCase()] ?? m;
    })
    .replace(/\r\n?/g, "\n")
    .split("\n").map((l) => l.replace(/[ \t ]+/g, " ").trim()).join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** A line's label, without emoji, bullets or symbols before it, folded ("📌 Cargo :" → "cargo"). */
const lineLabel = (line: string) => {
  const m = /^[^\p{L}\p{N}]*([\p{L}\p{N}][^:]{0,40}?)\s*:\s*(.*)$/u.exec(line);
  return m ? { label: fold(m[1]).replace(/[?]/g, "").trim(), value: m[2].trim() } : null;
};

const FICHA_LABELS = {
  prospect: ["nome do prospect", "prospect", "nome"],
  cargo: ["cargo"],
  setor: ["setor"],
  linkedin: ["linkedin"],
  canalContato: ["canal de contato", "canal"],
  data: ["data", "nova data"],
  motivo: ["por que prospectou", "porque prospectou", "por que prospectei"],
  motivoRemarcacao: ["motivo"],
} as const;
type FichaKey = keyof typeof FICHA_LABELS;

const keyOf = (label: string): FichaKey | null =>
  (Object.keys(FICHA_LABELS) as FichaKey[]).find((k) => (FICHA_LABELS[k] as readonly string[]).includes(label)) ?? null;

export type Ficha = {
  empresa: string | null; prospect: string | null; cargo: string | null; setor: string | null; linkedin: string | null;
  canalContato: string | null; data: string | null; motivo: string | null; motivoRemarcacao: string | null;
};

const TITLE = /^[^\p{L}]*ficha de (at|remarcacao)\s*[-–—:]\s*(.+)$/u;

/**
 * Reads a Ficha de AT or Ficha de Remarcação by label name (case, accents, an emoji or bullet
 * before the label and extra spaces don't matter). "Por que prospectou?" can span several lines and
 * ends at a line that starts with "@" (the CN), a "Registrada em"/"Remarcada em" line or the end.
 */
export function parseFicha(text: string): Ficha {
  const out: Ficha = { empresa: null, prospect: null, cargo: null, setor: null, linkedin: null, canalContato: null, data: null, motivo: null, motivoRemarcacao: null };
  const lines = text.split("\n");
  let inMotivo = false;
  const motivo: string[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    const folded = fold(line);
    const title = TITLE.exec(folded);
    if (title && out.empresa === null) {
      out.empresa = line.replace(/^[^\p{L}]*ficha de \S+\s*[-–—:]\s*/iu, "").trim() || null;
      continue;
    }
    if (inMotivo) {
      if (/^@/.test(line) || /^(registrada|remarcada) em\b/.test(folded) || /^hunter\s*:/.test(folded)) { inMotivo = false; continue; }
      const next = lineLabel(line);
      if (next && keyOf(next.label) && keyOf(next.label) !== "motivo") inMotivo = false;
      else { motivo.push(line); continue; }
    }
    // "Por que prospectou? texto" (the skill's ficha ends the label with "?", not ":")
    const why = /^[^\p{L}]*(por ?que prospect(ou|ei))\s*\??\s*:?\s*(.*)$/u.exec(folded);
    if (why) { inMotivo = true; const rest = line.replace(/^[^\p{L}]*por ?qu[eê] prospect\S*\s*\??\s*:?\s*/iu, "").trim(); if (rest) motivo.push(rest); continue; }
    const lv = lineLabel(line);
    if (!lv) continue;
    const key = keyOf(lv.label);
    if (!key) continue;
    if (key === "motivo") { inMotivo = true; if (lv.value) motivo.push(lv.value); continue; }
    if (out[key] === null && lv.value) out[key] = lv.value;
  }
  out.motivo = motivo.join("\n").replace(/\n{2,}/g, "\n").trim() || null;
  return out;
}

const CHANNEL_WORDS = ["linkedin", "e-mail", "email", "whatsapp", "wpp", "cold call", "coldcall", "ligacao", "instagram"];

/** "LinkedIn, respondeu à 2ª mensagem" → "respondeu à 2ª mensagem"; just the channel → null. */
export function mensagemDoCanal(canalContato: string | null): string | null {
  if (!canalContato) return null;
  const t = canalContato.trim();
  const f = fold(t);
  const word = CHANNEL_WORDS.find((w) => f.startsWith(w));
  if (!word) return t || null;
  const rest = t.slice(word.length).replace(/^[\s,;:–—-]+/, "").trim();
  return rest || null;
}

const isFichaDeAt = (t: string) => /ficha de at\s*[-–—:]/.test(fold(t));
const isFichaDeRemarcacao = (t: string) => /ficha de remarcacao\s*[-–—:]/.test(fold(t));
const newestFirst = <T extends { add_time?: string | null; id: number }>(l: T[]) =>
  [...l].sort((a, b) => (isoFromPipedrive(b.add_time) ?? "").localeCompare(isoFromPipedrive(a.add_time) ?? "") || b.id - a.id);

/** The newest note with "Ficha de AT -", as text. */
export function fichaNote(notes: readonly PdNote[]): { id: number; text: string } | null {
  const n = newestFirst(notes.filter((x) => x.active_flag !== false && isFichaDeAt(htmlToText(x.content))))[0];
  return n ? { id: n.id, text: htmlToText(n.content) } : null;
}

/** The newest "Ficha de Remarcação -" note added at or after `since`, with its "Motivo:" line. */
export function remarcacaoNote(notes: readonly PdNote[], since: Date | null): { id: number; text: string; motivo: string | null } | null {
  const fresh = notes.filter((x) => {
    if (x.active_flag === false || !isFichaDeRemarcacao(htmlToText(x.content))) return false;
    const at = isoFromPipedrive(x.add_time);
    return !since || (at !== null && Date.parse(at) >= since.getTime());
  });
  const n = newestFirst(fresh)[0];
  if (!n) return null;
  const text = htmlToText(n.content);
  return { id: n.id, text, motivo: parseFicha(text).motivoRemarcacao };
}

// ---------------------------------------------------------------------------------------------
// Tasks and time

const TP = /^\s*(e-?mail|linkedin|whatsapp)\s*[-–—]\s*tp\s*([134])\b/i;
const AT_SUBJECT = /^\s*AT\s*[-–—]/i;

/** The skill's kind of a task by its subject prefix; tasks created by hand → null. */
export function skillTaskKind(subject: string | null | undefined): keyof TasksDoCard | null {
  const s = subject ?? "";
  if (AT_SUBJECT.test(s)) return "at";
  const m = TP.exec(s);
  return m ? (`tp${m[2]}` as "tp1" | "tp3" | "tp4") : null;
}

/** The skill's tasks of the card, the newest of each kind (open first); a missing kind is null. */
export function skillTasks(acts: readonly PdActivity[]): Required<TasksDoCard> {
  const out: Required<TasksDoCard> = { at: null, tp1: null, tp3: null, tp4: null };
  for (const kind of ["tp1", "tp3", "tp4"] as const) {
    const of = acts.filter((a) => !a.is_deleted && skillTaskKind(a.subject) === kind);
    const pick = newestFirst(of.filter((a) => !a.done))[0] ?? newestFirst(of)[0];
    out[kind] = pick?.id ?? null;
  }
  out.at = atTask(acts.filter((a) => !a.is_deleted && skillTaskKind(a.subject) === "at"), null)?.id ?? null;
  return out;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** "AT - 9h30 @joao.silva" → "09:30"; "AT - 15h" → "15:00"; no time → null. */
export function timeFromSubject(subject: string | null | undefined): string | null {
  const m = /AT\s*[-–—]\s*(\d{1,2})\s*h\s*(\d{2})?/i.exec(subject ?? "");
  if (!m || Number(m[1]) > 23 || Number(m[2] ?? 0) > 59) return null;
  return `${pad(Number(m[1]))}:${m[2] ?? "00"}`;
}

/** UTC "12:30" on 2026-11-26 → Brasília "09:30" (UTC-3, no daylight saving since 2019). */
export function brasiliaFromUtc(date: string, time: string): { date: string; time: string } | null {
  const m = /^(\d{2}):(\d{2})/.exec(time);
  if (!m || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const t = new Date(`${date}T${m[1]}:${m[2]}:00Z`);
  if (Number.isNaN(t.getTime())) return null;
  const b = new Date(t.getTime() - 3 * 3_600_000);
  return { date: b.toISOString().slice(0, 10), time: b.toISOString().slice(11, 16) };
}

const isMeeting = (a: PdActivity) => /^(meeting|reuniao)/i.test(a.type ?? "");

/**
 * The AT's time, "AAAA-MM-DD HH:MM" in Brasília: the "AT - " task's due_date with the time of its
 * subject; a card made by hand without that task: an open meeting with due_time (UTC). Else null.
 */
export function agendadaDoCard(acts: readonly PdActivity[]): { agendada: string; from: "at_task" | "meeting" } | null {
  const live = acts.filter((a) => !a.is_deleted);
  const task = atTask(live.filter((a) => skillTaskKind(a.subject) === "at"), null);
  if (task?.due_date && /^\d{4}-\d{2}-\d{2}$/.test(task.due_date)) {
    const t = timeFromSubject(task.subject);
    if (t) return { agendada: `${task.due_date} ${t}`, from: "at_task" };
    if (task.due_time) {
      const b = brasiliaFromUtc(task.due_date, task.due_time);
      if (b) return { agendada: `${b.date} ${b.time}`, from: "at_task" };
    }
  }
  const meeting = newestFirst(live.filter((a) => !a.done && isMeeting(a) && a.due_date && a.due_time))[0];
  if (meeting) {
    const b = brasiliaFromUtc(meeting.due_date!, meeting.due_time!);
    if (b) return { agendada: `${b.date} ${b.time}`, from: "meeting" };
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
// Which cards, and the `marcar`

/** Is this card a new outbound NTec AT? Only open cards at the AT stage, added since `autoSince`. */
export function atEligibility(d: PdAtDeal, cfg: AtSyncConfig): { ok: true } | { ok: false; reason: string } {
  if (!cfg.autoSince) return { ok: false, reason: "registro automático desligado (PIPEDRIVE_AT_AUTO_SINCE)" };
  if (!isOutboundCard(d, cfg)) return { ok: false, reason: "não é card de outbound NTec (funil, etiqueta ou Canal de Entrada)" };
  if (d.status !== "open") return { ok: false, reason: `card ${d.status}` };
  if (d.stage_id !== cfg.atStageId) return { ok: false, reason: "fora da etapa AT Diag. Agendada" };
  const added = isoFromPipedrive(d.add_time);
  if (!added || added.slice(0, 10) < cfg.autoSince) return { ok: false, reason: `criado antes de ${cfg.autoSince}` };
  return { ok: true };
}

/** Can this payload start a new AT? Cards outside the pipeline/label are dropped without calling the API. */
export function webhookWorthIt(body: unknown, cfg: Pick<MirrorConfig, "pipelineId" | "labelId">): boolean {
  if (!body || typeof body !== "object") return false;
  const b = body as Record<string, unknown>;
  const meta = (b["meta"] ?? {}) as Record<string, unknown>;
  const entity = String(meta["entity"] ?? meta["object"] ?? "");
  const data = (b["data"] ?? b["current"] ?? b["previous"] ?? {}) as Record<string, unknown>;
  if (entity === "deal") {
    const labels = Array.isArray(data["label_ids"]) ? (data["label_ids"] as unknown[]).map(Number) : null;
    const pipeline = data["pipeline_id"] == null ? null : Number(data["pipeline_id"]);
    if (pipeline !== null && cfg.pipelineId !== null && pipeline !== cfg.pipelineId) return false;
    if (labels && cfg.labelId !== null && !labels.includes(cfg.labelId)) return false;
    return true;
  }
  // activities and notes of cards the platform doesn't know yet only matter for the skill's AT task
  // (the caller also processes any event of a card that already has an AT or is pending)
  if (entity === "activity") return skillTaskKind(String(data["subject"] ?? "")) === "at";
  return false;
}

export type CardData = {
  deal: PdAtDeal; person: PdPerson | null; org: PdOrg | null; notes: readonly PdNote[]; acts: readonly PdActivity[];
  /** Option id → label of the Hunter and Setor da Empresa fields. */
  hunterOptions: ReadonlyMap<number, string>; sectorOptions: ReadonlyMap<number, string>;
  cns: readonly CnCandidate[];
};

export type MarcarDoCard =
  | { kind: "pending"; reason: string }
  | { kind: "ready"; pedido: PedidoMarcar; cnId: string | null; hunterOptionId: number | null; semFicha: boolean; issues: string[] };

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

/** The `marcar` of a card (same fields the skill sends), or why it can't be built yet. Never invents a value. */
export function marcarDoCard(c: CardData, cfg: AtSyncConfig): MarcarDoCard {
  const issues: string[] = [];
  const when = agendadaDoCard(c.acts);
  if (!when) return { kind: "pending", reason: "sem task \"AT - \" nem reunião com horário" };
  const agendada = dataHoraDaSkill(when.agendada);
  if (!agendada) return { kind: "pending", reason: `horário inválido: ${when.agendada}` };

  const ficha = fichaNote(c.notes);
  const f = ficha ? parseFicha(ficha.text) : null;
  if (!ficha) issues.push("sem ficha: card sem nota \"Ficha de AT -\"");

  const empresa = str(c.org?.name) ?? f?.empresa ?? null;
  const prospect = str(c.person?.name) ?? f?.prospect ?? null;
  if (!empresa) return { kind: "pending", reason: "card sem organização" };
  if (!prospect) return { kind: "pending", reason: "card sem pessoa" };

  const cf = c.deal.custom_fields ?? {};
  const hunterOptionId = cfg.hunterField ? optionId(cf[cfg.hunterField]) : null;
  let hunter: string | null = null;
  if (hunterOptionId === null) issues.push("campo Hunter vazio");
  else {
    const label = c.hunterOptions.get(hunterOptionId);
    if (!label) issues.push(`opção ${hunterOptionId} do campo Hunter não existe`);
    else if (fold(label) !== "nenhum") hunter = label.trim().replace(/^@/, "").toLowerCase();
  }

  const owner = c.deal.owner_id ?? null;
  const cn = owner === null ? null : c.cns.find((m) => m.pipedriveUserId === owner) ?? null;
  if (!cn) issues.push(owner === null ? "card sem dono (CN)" : `dono do card (usuário ${owner} do Pipedrive) sem pessoa na plataforma`);

  const sub = cfg.suborigemField ? optionId(cf[cfg.suborigemField]) : null;
  const code = sub === null ? null : cfg.suborigemChannels[sub] ?? null;
  if (sub === null) issues.push("Suborigem vazia");
  else if (!code) issues.push(`Suborigem ${sub} sem canal de outbound`);
  const canal = canalDaSkill(code);

  const cargoPessoa = cfg.personJobTitleField ? str(c.person?.custom_fields?.[cfg.personJobTitleField]) : null;
  const sectorOpt = cfg.sectorField ? optionId(cf[cfg.sectorField]) : null;
  const setor = f?.setor ?? (sectorOpt === null ? null : c.sectorOptions.get(sectorOpt) ?? null);

  return {
    kind: "ready", cnId: cn?.id ?? null, hunterOptionId, semFicha: !ficha, issues,
    pedido: {
      acao: "marcar", card: c.deal.id, hunter, cn: cn?.login ?? (cn ? cn.email.split("@")[0] : null), canal,
      mensagem: mensagemDoCanal(f?.canalContato ?? null), empresa, prospect,
      cargo: cargoPessoa ?? f?.cargo ?? null, setor, linkedin: f?.linkedin ?? null, motivo: f?.motivo ?? null,
      ficha: ficha?.text ?? null, agendada, pessoa: c.deal.person_id ?? null, organizacao: c.deal.org_id ?? null,
      tasks: skillTasks(c.acts),
    },
  };
}

/** Ten minutes: how long a skill reschedule (task already moved) waits for its Ficha de Remarcação note. */
export const REMARCACAO_WAIT_MS = 10 * 60_000;

/**
 * A reschedule seen on the AT task: should it wait for the skill's note, and with which reason?
 * Waits only when the task became `reuniao_remarcada` (the skill's mark), no new note exists yet and
 * the task changed less than ten minutes ago. `since` = the AT's last booking/reschedule.
 */
export function remarcacaoReason(task: PdActivity, notes: readonly PdNote[], since: Date | null, now: Date): { wait: true } | { wait: false; motivo: string | null; ficha: string | null } {
  const note = remarcacaoNote(notes, since);
  if (note) return { wait: false, motivo: note.motivo, ficha: note.text };
  const changed = isoFromPipedrive(task.update_time);
  const skillMark = /^reuniao_remarcada/i.test(task.type ?? "");
  if (skillMark && changed && now.getTime() - Date.parse(changed) < REMARCACAO_WAIT_MS) return { wait: true };
  return { wait: false, motivo: null, ficha: null };
}
