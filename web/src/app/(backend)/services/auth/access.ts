import prisma from "../db";
import { isAdminEmail, NO_ACCESS, PEOPLE_ADMINS, type Access } from "@/lib/auth/access";

/**
 * Papéis do usuário logado + admin. Usado pelo customSession do Better Auth.
 * Ciclo ativo primeiro; sem ciclo ativo (entre ciclos), vale o ciclo mais recente em que a pessoa
 * tem papel (planejado ou encerrado). Assim o LO cria/ativa o próximo ciclo e o GC atribui papéis
 * sem depender do admin (decisão do usuário, 2026-11-30).
 */
export async function getAccess(userId: string): Promise<Access> {
  if (!userId) return NO_ACCESS;
  const member = await prisma.member.findUnique({
    where: { userId },
    select: {
      id: true,
      isAdmin: true,
      active: true,
      cycleMemberships: {
        select: { cycleId: true, roles: true, cycle: { select: { status: true, startsOn: true } } },
        orderBy: { cycle: { startsOn: "desc" } },
      },
    },
  });
  if (!member || !member.active) return NO_ACCESS;
  const memberships = member.cycleMemberships;
  const anyActive = await hasActiveCycle(memberships);
  const current = anyActive
    ? memberships.find((m) => m.cycle.status === "ACTIVE")
    : memberships[0]; // most recent cycle (by start date)
  return {
    memberId: member.id,
    isAdmin: member.isAdmin,
    cycleId: current?.cycleId ?? null,
    roles: current?.roles ?? [],
  };
}

/** Is any cycle ACTIVE? Answered from the member's rows when possible, else one cheap query. */
async function hasActiveCycle(memberships: { cycle: { status: string } }[]): Promise<boolean> {
  if (memberships.some((m) => m.cycle.status === "ACTIVE")) return true;
  return (await prisma.cycle.count({ where: { status: "ACTIVE" } })) > 0;
}

/**
 * Chamado no primeiro login (databaseHooks.user.create.after).
 * Liga o `user` ao `member` com o mesmo e-mail (pessoas migradas do app antigo ou cadastradas pelo GC)
 * ou cria um `member` sem papéis: a pessoa entra, mas não vê nada até o GC atribuir um papel no ciclo.
 */
export async function linkOrCreateMember(user: { id: string; email: string; name: string }) {
  const email = user.email.trim().toLowerCase();
  const admin = isAdminEmail(email);
  return prisma.member.upsert({
    where: { email },
    update: { userId: user.id, ...(admin ? { isAdmin: true } : {}) },
    create: { email, userId: user.id, displayName: user.name || email.split("@")[0], isAdmin: admin },
  });
}

/** Names of the GCs and LOs to contact on "Aguardando acesso": active cycle, else the most recent one. */
export async function getPeopleAdminNames(): Promise<string[]> {
  const cycle =
    (await prisma.cycle.findFirst({ where: { status: "ACTIVE" }, select: { id: true } })) ??
    (await prisma.cycle.findFirst({ orderBy: { startsOn: "desc" }, select: { id: true } }));
  if (!cycle) return [];
  const rows = await prisma.cycleMember.findMany({
    where: { cycleId: cycle.id, roles: { hasSome: PEOPLE_ADMINS }, member: { active: true } },
    select: { member: { select: { displayName: true } } },
  });
  return rows.map((r) => r.member.displayName);
}
