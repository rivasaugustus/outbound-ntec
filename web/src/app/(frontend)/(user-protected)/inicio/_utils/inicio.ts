import { addDays } from "@/lib/date-only";
import type { Role } from "@/generated/prisma/enums";
import type { GoalSignal } from "@/lib/goal-signal";
import type { AtItem } from "../../ats/actions/ats";
import type { Person } from "../../pessoas/actions/people";
import type { PanelHunter } from "../../painel/actions/painel";
import type { NextWeek } from "../actions/inicio";

// Pure helpers of Início (B6c, prototype screens/inicio.js), unit-tested.

export type HomeRole = "LO" | "CN" | "GC" | "HUNTER";
const ORDER: HomeRole[] = ["LO", "CN", "GC", "HUNTER"];
export const HOME_LABEL: Record<HomeRole, string> = { LO: "LO", CN: "CN", GC: "GC", HUNTER: "Hunter" };

/** The homes a person can open, main first (LO > CN > GC > Hunter/Ingressante). Admin without roles → LO. */
export function homeRoles(roles: Role[], isAdmin: boolean): HomeRole[] {
  const has = (r: HomeRole) => (r === "HUNTER" ? roles.includes("HUNTER") || roles.includes("INGRESSANTE") : roles.includes(r));
  const list = ORDER.filter(has);
  return list.length ? list : isAdmin ? ["LO"] : [];
}

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The team's AT slots: mine, the rest of the team, free up to the target (no target → none). */
export function slots(mine: number, team: number, target: number | null): ("mine" | "team" | "free")[] {
  if (target === null) return [];
  const n = Math.max(target, team);
  return Array.from({ length: n }, (_, i) => (i < Math.min(mine, team) ? "mine" : i < team ? "team" : "free"));
}

// ── CN agenda ─────────────────────────────────────────────────────────────────────────────────

const TZ = "America/Sao_Paulo";
const DOW = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const local = (iso: string) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return { ymd: `${p.year}-${p.month}-${p.day}`, hm: `${p.hour}:${p.minute}` };
};
export const timeOf = (iso: string) => local(iso).hm;
/** "28/11 09:30" in São Paulo. */
export const whenOf = (iso: string) => { const l = local(iso); return `${l.ymd.slice(8, 10)}/${l.ymd.slice(5, 7)} ${l.hm}`; };

/** Monday → Friday of the agenda week, plus Saturday/Sunday when a meeting falls there. */
export function agendaDays(items: Pick<AtItem, "scheduledCurrent">[], monday: string, today: string) {
  const byDay = new Map<string, number[]>();
  items.forEach((a, i) => { const d = local(a.scheduledCurrent).ymd; byDay.set(d, [...(byDay.get(d) ?? []), i]); });
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
    .filter((d, i) => i < 5 || byDay.has(d))
    .map((d) => ({ ymd: d, day: d.slice(8, 10), dow: DOW[new Date(`${d}T12:00:00Z`).getUTCDay()], today: d === today, items: byDay.get(d) ?? [] }));
}

export type Attention = { key: string; icon: "noShow" | "noCard" | "moved" | "queue"; title: string; text: string; href: string; urgent: boolean };
const companyOf = (a: Pick<AtItem, "contact" | "companyNameRaw" | "prospectNameRaw">) => a.contact?.company?.name ?? a.companyNameRaw ?? a.contact?.name ?? a.prospectNameRaw;
const dm = (iso: string) => { const d = local(iso).ymd; return `${d.slice(8, 10)}/${d.slice(5, 7)}`; };

/** The CN screen's numbers, all from the agenda: no card (not canceled), no-shows, meetings already past and done. */
export function agendaCounts(items: Pick<AtItem, "status" | "pipedriveDealId" | "scheduledCurrent">[], now: string) {
  const past = items.filter((a) => a.status !== "CANCELED" && a.scheduledCurrent < now);
  return {
    noCard: items.filter((a) => a.pipedriveDealId === null && a.status !== "CANCELED").length,
    noShows: items.filter((a) => a.status === "NO_SHOW").length,
    past: past.length, done: past.filter((a) => a.status === "DONE").length,
  };
}

/** Evolução's last week when it is the given one (so a tile's number and its line come from the same source). */
export const currentOf = <W extends { weekId: string }>(weeks: W[], weekId: string): W | null => (weeks.at(-1)?.weekId === weekId ? weeks.at(-1)! : null);

/** "Precisa de você": no-shows, ATs without a card, moved ATs (of the agenda) and the queue. */
export function attentionItems(items: AtItem[], reconciliation: number): Attention[] {
  const out: Attention[] = [];
  for (const a of items.filter((x) => x.status === "NO_SHOW"))
    out.push({ key: `ns-${a.id}`, icon: "noShow", title: `${companyOf(a)}: no-show em ${dm(a.scheduledCurrent)}`, text: `Combine a remarcação${a.hunter ? ` com ${firstName(a.hunter.displayName)}` : ""}.`, href: "/ats", urgent: true });
  const noCard = items.filter((x) => x.pipedriveDealId === null && x.status !== "CANCELED");
  if (noCard.length) out.push({ key: "nocard", icon: "noCard", title: noCard.length === 1 ? "1 AT sem card no Pipedrive" : `${noCard.length} ATs sem card no Pipedrive`, text: noCard.slice(0, 3).map(companyOf).join(", ") + (noCard.length > 3 ? "…" : "."), href: "/ats", urgent: true });
  if (reconciliation) out.push({ key: "queue", icon: "queue", title: reconciliation === 1 ? "1 AT na fila de conciliação" : `${reconciliation} ATs na fila de conciliação`, text: "Chegaram pela skill sem contato identificado.", href: "/conciliacao", urgent: false });
  for (const a of items.filter((x) => x.reschedules > 0 && x.status === "SCHEDULED"))
    out.push({ key: `mv-${a.id}`, icon: "moved", title: `${companyOf(a)} remarcada`, text: `Era ${dm(a.scheduledOriginal)}, agora ${dm(a.scheduledCurrent)} às ${timeOf(a.scheduledCurrent)}.`, href: "/ats", urgent: false });
  return out;
}

// ── LO ────────────────────────────────────────────────────────────────────────────────────────

/** Who needs a talk: ok = companies ≥ N and nothing late; near = ≥ 70% of N and < 5 late; else low. No company target → late touches only. */
export function hunterStatus(h: Pick<PanelHunter, "companies" | "lateToday" | "prospects">, companyTarget: number | null): GoalSignal {
  const goal = h.prospects ? companyTarget : null;
  if (goal === null) return h.lateToday === 0 ? "ok" : h.lateToday < 5 ? "near" : "low";
  if (h.companies >= goal && h.lateToday === 0) return "ok";
  return h.companies >= goal * 0.7 && h.lateToday < 5 ? "near" : "low";
}
const RANK: Record<GoalSignal, number> = { low: 0, near: 1, ok: 2 };
export function teamRows<H extends Pick<PanelHunter, "companies" | "lateToday" | "prospects" | "name">>(hunters: H[], companyTarget: number | null) {
  return hunters.map((h) => ({ ...h, status: hunterStatus(h, companyTarget) }))
    .sort((a, b) => RANK[a.status] - RANK[b.status] || b.lateToday - a.lateToday || a.name.localeCompare(b.name));
}

export type Check = { key: string; title: string; text: string; href: string; done: boolean };
const wkName = (n: number) => `S${String(n).padStart(2, "0")}`;

/** "Preparar a próxima semana": what the data can tell (week, targets, allocations, queue). */
export function prepareChecklist(next: NextWeek | null, thisWeek: number, reconciliation: number): { title: string; items: Check[] } {
  const name = wkName(next?.number ?? thisWeek + 1);
  const items: Check[] = [];
  if (!next) items.push({ key: "week", title: `Criar a semana ${name}`, text: "A próxima semana ainda não existe no ciclo.", href: "/ciclos", done: false });
  else {
    const missing = [next.companyTarget === null && "empresas por hunter", next.atTarget === null && "ATs da equipe"].filter(Boolean);
    items.push({ key: "targets", title: `Definir as metas de ${name}`, text: missing.length ? `Falta: ${missing.join(" e ")}.` : `${next.companyTarget} empresas por hunter · ${next.atTarget} ATs da equipe.`, href: "/ciclos", done: !missing.length });
    const left = next.toAllocate - next.allocated;
    items.push({ key: "alloc", title: left > 0 ? `Alocar ${plural(left, "hunter", "hunters")} em ${name}` : `Hunters alocados em ${name}`, text: `${next.allocated} de ${next.toAllocate} com setor.`, href: "/alocacoes", done: left <= 0 });
  }
  items.push({ key: "queue", title: reconciliation ? `Conciliar ${plural(reconciliation, "AT", "ATs")}` : "Fila de conciliação vazia", text: "ATs da skill sem contato identificado.", href: "/conciliacao", done: reconciliation === 0 });
  return { title: `Preparar ${name}`, items };
}

/** Points of a sparkline in a w×h box (nulls skipped); null below 2 values. */
export function sparkPoints(values: (number | null)[], w = 96, h = 32, goal: number | null = null) {
  const vs = values.filter((v): v is number => v !== null);
  if (vs.length < 2) return null;
  const max = Math.max(...vs, goal ?? 0) || 1, min = Math.min(0, ...vs);
  const x = (i: number) => (values.length === 1 ? w / 2 : (i / (values.length - 1)) * (w - 4) + 2);
  const y = (v: number) => h - 2 - ((v - min) / (max - min || 1)) * (h - 4);
  const pts = values.flatMap((v, i) => (v === null ? [] : [[+x(i).toFixed(1), +y(v).toFixed(1)] as const]));
  return { pts, goalY: goal === null ? null : +y(goal).toFixed(1) };
}

// ── GC ────────────────────────────────────────────────────────────────────────────────────────

export const ROLE_LABEL: Record<Role, string> = { HUNTER: "Hunter", INGRESSANTE: "Ingressante", CN: "CN", LO: "LO", GC: "GC" };
/** Active people: by role, waiting for a role (logged in, no role in the cycle), not logged in yet. */
export function peopleSummary(members: Person[]) {
  const active = members.filter((m) => m.active);
  return {
    active: active.length,
    byRole: (Object.keys(ROLE_LABEL) as Role[]).map((r) => ({ role: r, people: active.filter((m) => m.roles.includes(r)) })),
    waiting: active.filter((m) => m.hasLoggedIn && !m.roles.length),
    notLoggedIn: active.filter((m) => !m.hasLoggedIn && m.roles.length),
  };
}
