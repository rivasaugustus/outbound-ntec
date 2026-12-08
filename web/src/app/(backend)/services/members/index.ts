import { PEOPLE_ADMINS } from "@/lib/auth/access";
import prisma from "@/backend/services/db";
import type { CreateMemberInput, UpdateMemberInput } from "@/backend/schemas";
import type { Role } from "@/generated/prisma/enums";
import { ApiError, conflict, notFound } from "@/utils/api/server/apiError";

// B1: roles are per cycle; a person can hold several. People are deactivated, never deleted.

/** Explicit cycle, or the active one (404/409 when there is none). */
export async function resolveCycle(cycleId?: string) {
  const cycle = cycleId
    ? await prisma.cycle.findUnique({ where: { id: cycleId } })
    : await prisma.cycle.findFirst({ where: { status: "ACTIVE" } });
  if (!cycle) throw cycleId ? notFound("Ciclo") : conflict("Não há ciclo ativo; informe cycleId");
  return cycle;
}

export async function listMembers(cycleId?: string) {
  const cycle = await resolveCycle(cycleId);
  const members = await prisma.member.findMany({
    orderBy: [{ active: "desc" }, { displayName: "asc" }],
    select: {
      id: true, email: true, displayName: true, messageName: true, gender: true, login: true, aliases: true,
      pipedriveUserId: true, pipedriveHunterOptionId: true, isAdmin: true, active: true, userId: true,
      cycleMemberships: { where: { cycleId: cycle.id }, select: { roles: true } },
      user: { select: { sessions: { orderBy: { updatedAt: "desc" }, take: 1, select: { updatedAt: true } } } },
    },
  });
  return {
    cycle: { id: cycle.id, code: cycle.code, status: cycle.status },
    members: members.map(({ cycleMemberships, user, userId, ...m }) => ({
      ...m,
      roles: cycleMemberships[0]?.roles ?? [],
      hasLoggedIn: userId !== null,
      lastSeenAt: user?.sessions[0]?.updatedAt ?? null,
    })),
  };
}

export async function createMember({ roles, cycleId, ...data }: CreateMemberInput) {
  const cycle = roles?.length ? await resolveCycle(cycleId) : null;
  return prisma.$transaction(async (tx) => {
    const member = await tx.member.create({ data }); // duplicate e-mail/login → P2002 → 409
    if (cycle && roles?.length) {
      await tx.cycleMember.create({ data: { cycleId: cycle.id, memberId: member.id, roles } });
    }
    return member;
  });
}

export async function updateMember(id: string, data: UpdateMemberInput, actorMemberId: string | null) {
  const member = await prisma.member.findUnique({ where: { id }, select: { id: true } });
  if (!member) throw notFound("Pessoa");
  if (data.active === false && id === actorMemberId) throw conflict("Você não pode desativar a si mesmo");
  return prisma.member.update({ where: { id }, data });
}

/** The gender used in the caller's messages, or null when the account has no member record. */
export async function myGender(memberId: string | null) {
  if (!memberId) return null;
  return (await prisma.member.findUnique({ where: { id: memberId }, select: { gender: true } }))?.gender ?? null;
}

/** The caller's own gender for [CONSULTOR]/[OBRIGADO]. Only their own record: the id comes from the session. */
export async function setMyGender(memberId: string | null, gender: "MASCULINO" | "FEMININO") {
  if (!memberId) throw conflict("Sua conta não tem cadastro de pessoa");
  const m = await prisma.member.update({ where: { id: memberId }, data: { gender }, select: { gender: true } });
  return { gender: m.gender };
}

export async function setRoles(memberId: string, roles: Role[], cycleId: string | undefined, actorMemberId: string | null) {
  const cycle = await resolveCycle(cycleId);
  if (cycle.status === "CLOSED") throw conflict("Ciclo encerrado: papéis não podem mudar");
  const member = await prisma.member.findUnique({ where: { id: memberId }, select: { active: true } });
  if (!member) throw notFound("Pessoa");
  if (!member.active && roles.length) throw new ApiError(400, "Reative a pessoa antes de dar papéis");
  if (memberId === actorMemberId && !roles.some((r) => PEOPLE_ADMINS.includes(r)) && cycle.status === "ACTIVE") {
    throw conflict("Você perderia o acesso a Pessoas e papéis: mantenha o papel de GC ou de LO");
  }

  const where = { cycleId_memberId: { cycleId: cycle.id, memberId } };
  if (!roles.length) {
    await prisma.cycleMember.deleteMany({ where: { cycleId: cycle.id, memberId } });
    return { cycleId: cycle.id, memberId, roles: [] };
  }
  const row = await prisma.cycleMember.upsert({ where, update: { roles }, create: { cycleId: cycle.id, memberId, roles } });
  return { cycleId: row.cycleId, memberId: row.memberId, roles: row.roles };
}

/**
 * B1c: each person's photo is the one of their PJ Google account (`user.image`, refreshed at every
 * login). `{ memberId: url }` for members with a linked user and an https photo; the rest show initials.
 */
export async function memberAvatars(): Promise<Record<string, string>> {
  const rows = await prisma.member.findMany({
    where: { user: { image: { not: null } } },
    select: { id: true, user: { select: { image: true } } },
  });
  return Object.fromEntries(rows.flatMap((m) => {
    const url = m.user?.image;
    return url && url.startsWith("https://") ? [[m.id, url]] : [];
  }));
}
