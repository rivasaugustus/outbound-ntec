import { randomUUID } from "node:crypto";
import type { Source, Target } from "../lib/db";
import type { Prisma } from "../../../src/generated/prisma/client";
import type { Report } from "../lib/report";
import { displayNameOf, genderOf, pendingEmail, roleOfPapel, type Role } from "../lib/transforms";
import { DEFAULT_ALLOWED_EMAIL_DOMAIN } from "../../../src/lib/auth/allowed-domain";

// Phase 1 (mapping.md "Pessoas"): auth.users + profiles + user_roles + time_comercial → member.
// member.id = the old auth id (every link in the old data points at it); no Better Auth `user` is
// created: the first Google login links it by e-mail (and C2d relinks the logins that already exist).

type AuthUser = { id: string; email: string | null; created_at: Date };
type Profile = { id: string; display_name: string | null; email: string | null; gender: string; message_name: string | null; created_at: Date };
type Team = { login: string; nome: string; papel: string; apelidos: string[] | null; ativo: boolean; user_id: string | null; pipedrive_user_id: number | null; pipedrive_hunter_option_id: number | null };

export type People = {
  ids: Set<string>;
  byEmail: Map<string, string>;
  /** login and aliases (lowercase) → member id, for hunter_login / cn_login */
  byLogin: Map<string, string>;
  /** time_comercial.papel of each member (roles in the current cycle) */
  papel: Map<string, Role>;
};

export async function loadPeople(src: Source, db: Target, report: Report, domain = DEFAULT_ALLOWED_EMAIL_DOMAIN): Promise<People> {
  const [users, profiles, admins, team] = await Promise.all([
    src.rows<AuthUser>(`SELECT id::text, email, created_at FROM auth.users`),
    src.rows<Profile>(`SELECT id::text, display_name, email, gender, message_name, created_at FROM public.profiles`),
    src.rows<{ user_id: string }>(`SELECT DISTINCT user_id::text FROM public.user_roles WHERE role = 'admin'`),
    src.rows<Team>(`SELECT login, nome, papel, apelidos, ativo, user_id::text, pipedrive_user_id::int AS pipedrive_user_id, pipedrive_hunter_option_id::int AS pipedrive_hunter_option_id FROM public.time_comercial`),
  ]);
  const profileOf = new Map(profiles.map((p) => [p.id, p]));
  const adminIds = new Set(admins.map((a) => a.user_id));
  const userIds = new Set(users.map((u) => u.id));
  const teamOf = new Map(team.filter((t) => t.user_id && userIds.has(t.user_id)).map((t) => [t.user_id!, t]));
  const seenPd = new Set<number>();
  const pdId = (t: Team | undefined, who: string) => {
    const v = t?.pipedrive_user_id ?? null;
    if (v === null) return null;
    if (seenPd.has(v)) { report.warn("pipedrive_user_id repetido (ficou só no primeiro)", `${who}: ${v}`); return null; }
    seenPd.add(v); return v;
  };

  const rows: Prisma.MemberCreateManyInput[] = [];
  const people: People = { ids: new Set(), byEmail: new Map(), byLogin: new Map(), papel: new Map() };
  const addLogins = (id: string, t: Team | undefined) => {
    for (const l of [t?.login, ...(t?.apelidos ?? [])].filter(Boolean) as string[]) {
      const k = l.trim().toLowerCase();
      const other = people.byLogin.get(k);
      if (other && other !== id) report.warn("Login ou apelido usado por duas pessoas (ficou com a primeira)", k);
      else people.byLogin.set(k, id);
    }
    const r = roleOfPapel(t?.papel);
    if (t && !r) report.warn("Papel desconhecido em time_comercial", `${t.login}: ${t.papel}`);
    if (r && t?.ativo) people.papel.set(id, r); // inactive people keep their history, not a role in the current cycle
  };

  for (const u of users) {
    const p = profileOf.get(u.id);
    const email = (u.email || p?.email || "").trim().toLowerCase();
    if (!email) { report.warn("Usuário sem e-mail (não migrado)", u.id); continue; }
    if (!email.endsWith(`@${domain}`)) report.warn(`E-mail fora de @${domain} (não vai conseguir entrar)`, email);
    const t = teamOf.get(u.id);
    rows.push({
      id: u.id, email, displayName: displayNameOf(p?.display_name, t?.nome, email), messageName: p?.message_name?.trim() || null,
      gender: genderOf(p?.gender), login: t?.login?.trim() || null, aliases: (t?.apelidos ?? []).map((a) => a.trim()).filter(Boolean),
      pipedriveUserId: pdId(t, email), pipedriveHunterOptionId: t?.pipedrive_hunter_option_id ?? null,
      isAdmin: adminIds.has(u.id), active: t ? t.ativo : true, createdAt: p?.created_at ?? u.created_at,
    });
    people.ids.add(u.id); people.byEmail.set(email, u.id); addLogins(u.id, t);
  }

  // team members who never created an account: a member without login, e-mail to be fixed by the LO
  for (const t of team.filter((x) => !x.user_id || !userIds.has(x.user_id))) {
    const id = randomUUID();
    let email = pendingEmail(t.login);
    for (let n = 2; people.byEmail.has(email); n++) email = pendingEmail(`${t.login}${n}`); // "João" and "Joao"
    report.warn("Pessoa do time comercial sem conta (e-mail provisório: o GC corrige em Pessoas e papéis)", `${t.nome} (${t.login}) → ${email}`);
    rows.push({
      id, email, displayName: t.nome.trim() || t.login, gender: "SEM_ARTIGO", login: t.login.trim(), aliases: (t.apelidos ?? []).filter(Boolean),
      pipedriveUserId: pdId(t, t.login), pipedriveHunterOptionId: t.pipedrive_hunter_option_id, active: t.ativo,
    });
    people.ids.add(id); people.byEmail.set(email, id); addLogins(id, t);
  }

  await db.member.createMany({ data: rows });
  report.count("Pessoas (member)", rows.length);
  report.count("  admins do app antigo (isAdmin)", rows.filter((r) => r.isAdmin).length);
  return people;
}
