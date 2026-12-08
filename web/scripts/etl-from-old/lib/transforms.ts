// Pure transforms of the ETL (unit-tested in tests/unit/lib/etl-transforms.test.ts).
// Rules from docs/data-model/mapping.md; each function names the row it maps.

import { addDays, todayYmd } from "../../../src/lib/date-only";

export type Role = "HUNTER" | "CN" | "LO" | "GC" | "INGRESSANTE";
const ROLES: readonly Role[] = ["HUNTER", "CN", "LO", "GC", "INGRESSANTE"];

/** profiles.gender: masculino/feminino/sem_artigo. */
export function genderOf(g: string | null | undefined): "MASCULINO" | "FEMININO" | "SEM_ARTIGO" {
  const x = (g ?? "").trim().toLowerCase();
  return x === "masculino" ? "MASCULINO" : x === "feminino" ? "FEMININO" : "SEM_ARTIGO";
}

/** profiles.display_name, else time_comercial.nome, else the e-mail's local part. */
export function displayNameOf(profile: string | null | undefined, team: string | null | undefined, email: string): string {
  return profile?.trim() || team?.trim() || email.split("@")[0];
}

/** periods.kind: competicao → HACKATHON, ciclo → CYCLE. */
export function cycleKindOf(kind: string): "CYCLE" | "HACKATHON" | null {
  const k = kind.trim().toLowerCase();
  return k === "ciclo" || k === "cycle" ? "CYCLE" : k === "competicao" || k === "competição" || k === "hackathon" ? "HACKATHON" : null;
}

/** periods.status: active → ACTIVE, closed → CLOSED, anything else → PLANNED. */
export function cycleStatusOf(status: string): "ACTIVE" | "CLOSED" | "PLANNED" {
  const s = status.trim().toLowerCase();
  return s === "active" || s === "ativo" ? "ACTIVE" : s === "closed" || s === "encerrado" || s === "fechado" ? "CLOSED" : "PLANNED";
}

/** time_comercial.papel → role (hunter, cn…); null when unknown. */
export function roleOfPapel(papel: string | null | undefined): Role | null {
  const p = (papel ?? "").trim().toUpperCase();
  return (ROLES as readonly string[]).includes(p) ? (p as Role) : null;
}

/** ETL_ROLE_OVERRIDES "a@x=LO+CN;b@x=GC" → e-mail (lowercase) → roles. Unknown roles throw. */
export function parseRoleOverrides(raw: string): Map<string, Role[]> {
  const out = new Map<string, Role[]>();
  for (const part of raw.split(";").map((s) => s.trim()).filter(Boolean)) {
    const [email, roles] = part.split("=").map((s) => s?.trim());
    if (!email || !roles) throw new Error(`ETL_ROLE_OVERRIDES: item inválido "${part}"`);
    const list = roles.split("+").map((r) => r.trim().toUpperCase());
    const bad = list.filter((r) => !(ROLES as readonly string[]).includes(r));
    if (bad.length) throw new Error(`ETL_ROLE_OVERRIDES: papel desconhecido ${bad.join(", ")}`);
    out.set(email.toLowerCase(), [...new Set(list)] as Role[]);
  }
  return out;
}

/** Most common value (ties: the larger) and whether the values diverge. alocacoes.meta_empresas → week.companyTarget. */
export function modeOf(values: number[]): { value: number | null; divergent: boolean } {
  if (!values.length) return { value: null, divergent: false };
  const freq = new Map<number, number>();
  for (const v of values) freq.set(v, (freq.get(v) ?? 0) + 1);
  const [value] = [...freq].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0];
  return { value, divergent: freq.size > 1 };
}

/** Local date (YYYY-MM-DD) of a timestamp in the org timezone. */
export const localYmd = (at: Date | string, timezone = "America/Sao_Paulo") => todayYmd(timezone, new Date(at));

export type CycleSpan = { id: string; code: string; startsOn: string; endsOn: string | null };

/**
 * cycle.endsOn for the no-overlap constraint: a cycle ends at its last week (or closing day), and
 * never on or after the next cycle's start (capped to the day before; reported). The last cycle may
 * stay open-ended. Input sorted or not; output sorted by start.
 */
/**
 * Periods the old app used as single weeks before the real cycle existed (user decision 2026-12-07,
 * Mc Leadinho): a period WITHOUT weeks whose dates lie inside a period of the same kind that HAS weeks
 * is merged into that host. Returns mergedId → hostId; the rest stay cycles.
 */
export function mergeWeekPeriods(spans: (CycleSpan & { kind: string; hasWeeks: boolean })[]): Map<string, string> {
  const hosts = spans.filter((s) => s.hasWeeks);
  const alias = new Map<string, string>();
  for (const s of spans) {
    if (s.hasWeeks || !s.endsOn) continue;
    const host = hosts.find((h) => h.kind === s.kind && h.startsOn <= s.startsOn && (!h.endsOn || s.endsOn! <= h.endsOn));
    if (host) alias.set(s.id, host.id);
  }
  return alias;
}

export function cycleEnds(spans: CycleSpan[]): { spans: CycleSpan[]; capped: { code: string; from: string; to: string }[] } {
  const sorted = [...spans].sort((a, b) => a.startsOn.localeCompare(b.startsOn));
  const capped: { code: string; from: string; to: string }[] = [];
  const out = sorted.map((s, i) => {
    const next = sorted[i + 1];
    let endsOn = s.endsOn;
    if (next) {
      const limit = addDays(next.startsOn, -1);
      if (!endsOn || endsOn > limit) {
        capped.push({ code: s.code, from: endsOn ?? "(sem fim)", to: limit });
        endsOn = limit;
      }
    }
    if (endsOn && endsOn < s.startsOn) endsOn = s.startsOn;
    return { ...s, endsOn };
  });
  return { spans: out, capped };
}

/** The row with the latest `at` per key (e.g. alocacoes by safra + user, by vigente_desde). */
export function latestBy<T>(rows: T[], key: (r: T) => string, at: (r: T) => string | Date): { kept: T[]; dropped: T[] } {
  const best = new Map<string, T>();
  const dropped: T[] = [];
  for (const r of rows) {
    const k = key(r), cur = best.get(k);
    if (!cur) { best.set(k, r); continue; }
    if (new Date(at(r)) > new Date(at(cur))) { dropped.push(cur); best.set(k, r); } else dropped.push(r);
  }
  return { kept: [...best.values()], dropped };
}

/** ab_testes.status → experiment status (unknown → PLANNED, reported by the caller). */
export function experimentStatusOf(status: string): "PLANNED" | "RUNNING" | "FINISHED" | null {
  const s = status.trim().toLowerCase();
  if (["rodando", "ativo", "em_andamento", "em andamento", "running", "active"].includes(s)) return "RUNNING";
  if (["encerrado", "concluido", "concluído", "finalizado", "finished", "closed"].includes(s)) return "FINISHED";
  if (["planejado", "rascunho", "planned", "draft"].includes(s)) return "PLANNED";
  return null;
}

/** companies.porte (free text) → company_size.code. */
export function sizeCode(label: string): string {
  return label.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "sem_porte";
}

/** E-mail for a team member who never logged in (member.email is required; the LO fixes it). */
export const pendingEmail = (login: string) =>
  `${login.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9._-]/g, "") || "sem_login"}@pendente.invalid`;
