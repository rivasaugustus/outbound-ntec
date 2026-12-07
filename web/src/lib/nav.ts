import type { Role } from "@/generated/prisma/enums";
import { hasAnyRole, LEADERSHIP, PEOPLE_ADMINS, CONFIGURATORS, PROSPECTORS, type Access } from "@/lib/auth/access";

// Sidebar from the approved prototype (docs/frontend/prototype/README.md), by role.
// `roles: "any"` = any role in the cycle. Admin sees everything.

export type IconName =
  | "house" | "send" | "rotate-ccw" | "messages-square" | "users" | "calendar-check"
  | "layout-dashboard" | "book-open" | "sliders-horizontal" | "shield-check";

type Gate = "any" | readonly Role[];

/** `count`: a number shown next to the route (and on its section in the rail), e.g. the reconciliation queue. */
export type NavCount = "reconciliation";
export type NavRoute = { href: string; label: string; roles?: Gate; count?: NavCount };
export type NavSection = { id: string; label: string; icon: IconName; roles: Gate; routes: NavRoute[]; group: 0 | 1 | 2 };

export const NAV: NavSection[] = [
  { id: "inicio", label: "Início", icon: "house", roles: "any", group: 0, routes: [{ href: "/inicio", label: "Início" }] },
  { id: "envios", label: "Envios de hoje", icon: "send", roles: PROSPECTORS, group: 0, routes: [{ href: "/envios", label: "Envios de hoje" }] },
  { id: "retomadas", label: "Retomadas", icon: "rotate-ccw", roles: PROSPECTORS, group: 0, routes: [{ href: "/retomadas", label: "Retomadas" }] },
  { id: "conversas", label: "Conversas", icon: "messages-square", roles: PROSPECTORS, group: 0, routes: [{ href: "/conversas", label: "Conversas" }] },
  {
    id: "base", label: "Contatos e empresas", icon: "users", roles: "any", group: 0,
    routes: [
      { href: "/contatos", label: "Contatos" },
      { href: "/empresas", label: "Empresas", roles: PROSPECTORS },
      { href: "/importar", label: "Importar conexões", roles: PROSPECTORS },
    ],
  },
  {
    id: "ats", label: "ATs", icon: "calendar-check", roles: "any", group: 0,
    routes: [{ href: "/ats", label: "ATs" }, { href: "/calendario", label: "Calendário" }, { href: "/conciliacao", label: "Conciliação", roles: LEADERSHIP, count: "reconciliation" }],
  },
  {
    id: "painel", label: "Painel", icon: "layout-dashboard", roles: LEADERSHIP, group: 1,
    routes: [
      { href: "/painel", label: "Semana" },
      { href: "/evolucao", label: "Evolução" },
      { href: "/hunters", label: "Hunters" },
      { href: "/competicao", label: "Competição" },
      { href: "/testes-ab", label: "Testes A/B" },
    ],
  },
  { id: "modelos", label: "Modelos de mensagem", icon: "book-open", roles: "any", group: 1, routes: [{ href: "/modelos", label: "Modelos de mensagem" }] },
  {
    id: "config", label: "Configuração", icon: "sliders-horizontal", roles: CONFIGURATORS, group: 2,
    routes: [
      { href: "/ciclos", label: "Ciclos e semanas" },
      { href: "/alocacoes", label: "Alocações" },
      { href: "/cadencia", label: "Cadência e mensagens" },
      { href: "/personas", label: "Personas" },
      { href: "/setores", label: "Setores e portes" },
      { href: "/bloqueios", label: "Bloqueios" },
    ],
  },
  { id: "pessoas", label: "Pessoas e papéis", icon: "shield-check", roles: PEOPLE_ADMINS, group: 2, routes: [{ href: "/pessoas", label: "Pessoas e papéis" }] },
];

/** Logged in and allowed into the app (has a role, or is admin). Otherwise: "Aguardando acesso". */
export function hasAppAccess(access: Access | null | undefined): boolean {
  return !!access && (access.isAdmin || access.roles.length > 0);
}

function passes(access: Access, gate: Gate | undefined): boolean {
  if (!gate) return true;
  if (gate === "any") return hasAppAccess(access);
  return hasAnyRole(access, gate);
}

/** Sections and routes this person can see, in sidebar order. */
export function navFor(access: Access | null | undefined): NavSection[] {
  if (!access || !hasAppAccess(access)) return [];
  return NAV.filter((s) => passes(access, s.roles))
    .map((s) => ({ ...s, routes: s.routes.filter((r) => passes(access, r.roles)) }))
    .filter((s) => s.routes.length > 0);
}

/** The section that owns a pathname (exact route or a sub-path of it). */
export function sectionForPath(sections: NavSection[], pathname: string): NavSection | undefined {
  return sections.find((s) => s.routes.some((r) => pathname === r.href || pathname.startsWith(`${r.href}/`)));
}

/** Every app route in the nav (used to know which paths are app pages). */
export const ALL_APP_ROUTES: string[] = NAV.flatMap((s) => s.routes.map((r) => r.href));
