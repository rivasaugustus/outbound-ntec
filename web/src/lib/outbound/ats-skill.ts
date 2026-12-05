import type { AtStatus } from "@/generated/prisma/enums";
import { personNameKey } from "./linkedin";
import { sameCompany } from "./ats";

// Contract between the criar-card skill (claude.ai) and the platform: POST /api/public/ats with
// `Authorization: Bearer <ATS_INGEST_TOKEN>`. Three actions, all idempotent:
//   - conferir: ATs with the same card or prospect (duplicate, or find the card to reschedule);
//   - marcar: records the AT of the card just created (a repeated card doesn't duplicate);
//   - remarcar: logs the new time (the same new time twice doesn't duplicate).
// Ported unchanged from the old app (siteProspec-o src/lib/atsSkill.ts): field names, messages and
// answers are the skill's, in Portuguese, so the skill keeps working when it points here.

const CANAIS = ["LinkedIn", "E-mail", "WhatsApp", "Cold Call", "Instagram"] as const;

export type TasksDoCard = { at?: number | null; tp1?: number | null; tp3?: number | null; tp4?: number | null };
export type PedidoConferir = { acao: "conferir"; empresa: string; prospect: string; card: number | null };
export type PedidoMarcar = {
  acao: "marcar"; card: number; hunter: string | null; cn: string | null; canal: string | null; mensagem: string | null;
  empresa: string; prospect: string; cargo: string | null; setor: string | null; linkedin: string | null; motivo: string | null;
  ficha: string | null; /** ISO with offset. */ agendada: string; pessoa: number | null; organizacao: number | null; tasks: TasksDoCard;
};
export type PedidoRemarcar = { acao: "remarcar"; card: number; /** ISO with offset. */ nova: string; motivo: string | null; ficha: string | null; tasks: TasksDoCard };
export type Pedido = PedidoConferir | PedidoMarcar | PedidoRemarcar;

/** "2026-11-20 10:00" or "2026-11-20T10:00" (Brasília), or ISO with an offset → ISO; else null. */
export function dataHoraDaSkill(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})$/.exec(t);
  if (m) {
    const iso = `${m[1]}T${m[2]}:${m[3]}:00-03:00`;
    return Number.isNaN(Date.parse(iso)) || Number(m[2]) > 23 || Number(m[3]) > 59 ? null : iso;
  }
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:\d{2})$/.test(t)) return Number.isNaN(Date.parse(t)) ? null : t;
  return null;
}

const texto = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const id = (v: unknown): number | null => {
  const n = typeof v === "string" && v.trim() ? Number(v) : v;
  return typeof n === "number" && Number.isInteger(n) && n > 0 ? n : null;
};
const login = (v: unknown) => texto(v)?.replace(/^@/, "").toLowerCase() ?? null;

function lerTasks(v: unknown): TasksDoCard {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return { at: id(o["at"]), tp1: id(o["tp1"]), tp3: id(o["tp3"]), tp4: id(o["tp4"]) };
}

/** The Ficha's channel in the platform's spelling, or null. */
export function canalDaSkill(v: unknown): string | null {
  const t = texto(v)?.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[\s_-]/g, "");
  if (!t) return null;
  const mapa: Record<string, (typeof CANAIS)[number]> = {
    linkedin: "LinkedIn", email: "E-mail", whatsapp: "WhatsApp", wpp: "WhatsApp", coldcall: "Cold Call", ligacao: "Cold Call", instagram: "Instagram",
  };
  return mapa[t] ?? null;
}

/** Validates the POST body: the request, or the message of what is missing. */
export function lerPedido(body: unknown): { pedido: Pedido } | { erro: string } {
  if (!body || typeof body !== "object") return { erro: "Corpo JSON obrigatório." };
  const b = body as Record<string, unknown>;
  const acao = b["acao"];
  if (acao === "conferir") {
    const empresa = texto(b["empresa"]) ?? "";
    const prospect = texto(b["prospect"]) ?? "";
    const card = id(b["card"]);
    if (!card && !prospect) return { erro: "Informe card ou prospect." };
    return { pedido: { acao, empresa, prospect, card } };
  }
  if (acao === "marcar") {
    const card = id(b["card"]);
    const empresa = texto(b["empresa"]);
    const prospect = texto(b["prospect"]);
    const agendada = dataHoraDaSkill(b["agendada"]);
    const faltam = [!card && "card", !empresa && "empresa", !prospect && "prospect", !agendada && "agendada (AAAA-MM-DD HH:MM, Brasília)"].filter(Boolean);
    if (faltam.length) return { erro: `Campos obrigatórios: ${faltam.join(", ")}.` };
    const canalBruto = texto(b["canal"]);
    const canal = canalDaSkill(canalBruto);
    if (canalBruto && !canal) return { erro: `Canal desconhecido: ${canalBruto}.` };
    return {
      pedido: {
        acao, card: card!, hunter: login(b["hunter"]), cn: login(b["cn"]), canal, mensagem: texto(b["mensagem"]), empresa: empresa!, prospect: prospect!,
        cargo: texto(b["cargo"]), setor: texto(b["setor"]), linkedin: texto(b["linkedin"]), motivo: texto(b["motivo"]), ficha: texto(b["ficha"]),
        agendada: agendada!, pessoa: id(b["pessoa"]), organizacao: id(b["organizacao"]), tasks: lerTasks(b["tasks"]),
      },
    };
  }
  if (acao === "remarcar") {
    const card = id(b["card"]);
    const nova = dataHoraDaSkill(b["nova"]);
    const faltam = [!card && "card", !nova && "nova (AAAA-MM-DD HH:MM, Brasília)"].filter(Boolean);
    if (faltam.length) return { erro: `Campos obrigatórios: ${faltam.join(", ")}.` };
    return { pedido: { acao, card: card!, nova: nova!, motivo: texto(b["motivo"]), ficha: texto(b["ficha"]), tasks: lerTasks(b["tasks"]) } };
  }
  return { erro: 'acao deve ser "conferir", "marcar" ou "remarcar".' };
}

/** "2026-11-20 10:00" in Brasília, the skill's format. */
export function paraSkill(at: Date, timezone = "America/Sao_Paulo"): string {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(at);
  const g = (t: string) => f.find((p) => p.type === t)?.value ?? "";
  return `${g("year")}-${g("month")}-${g("day")} ${g("hour")}:${g("minute")}`;
}

/** Old status names the skill reads. */
export const STATUS_DA_SKILL: Record<AtStatus, string> = { SCHEDULED: "agendada", DONE: "realizada", NO_SHOW: "no_show", CANCELED: "cancelada" };

export type AtParaConferir = {
  card: number | null; empresa: string; prospect: string; hunter: string | null; cn: string | null; canal: string | null;
  status: AtStatus; agendadaAtual: Date; tasks: TasksDoCard;
};

/** ATs of the same card or the same prospect (no accents or case); same company = duplicate, otherwise the skill asks. */
export function conferir(ats: readonly AtParaConferir[], p: PedidoConferir) {
  const nome = personNameKey(p.prospect);
  return ats
    .filter((a) => (p.card && a.card === p.card) || (nome && personNameKey(a.prospect) === nome))
    .map((a) => ({
      card: a.card, empresa: a.empresa, prospect: a.prospect, mesma_empresa: p.empresa ? sameCompany(a.empresa, p.empresa) : null,
      hunter: a.hunter, cn: a.cn, canal: a.canal, status: STATUS_DA_SKILL[a.status], agendada_atual: paraSkill(a.agendadaAtual),
      tasks: { at: a.tasks.at ?? null, tp1: a.tasks.tp1 ?? null, tp3: a.tasks.tp3 ?? null, tp4: a.tasks.tp4 ?? null },
    }));
}

/** Stable reference of a skill reschedule: the same instant written differently gives the same one (dedup by `at_event`). */
export const refRemarcacao = (card: number, nova: string) => `skill:remarcada:${card}:${new Date(nova).toISOString()}`;

/** Tasks the request informs (a reschedule recreates some), as at_pipedrive_activity kinds. */
export const tasksInformadas = (t: TasksDoCard) =>
  (["at", "tp1", "tp3", "tp4"] as const).flatMap((kind) => (t[kind] ? [{ kind, activityId: t[kind]! }] : []));
