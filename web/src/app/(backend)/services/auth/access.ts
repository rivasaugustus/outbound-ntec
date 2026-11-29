import prisma from "../db";
import { isAdminEmail, NO_ACCESS, type Access } from "@/lib/auth/access";

/** Papéis do usuário logado no ciclo ativo + admin. Usado pelo customSession do Better Auth. */
export async function getAccess(userId: string): Promise<Access> {
  if (!userId) return NO_ACCESS;
  const member = await prisma.member.findUnique({
    where: { userId },
    select: {
      id: true,
      isAdmin: true,
      active: true,
      cycleMemberships: {
        where: { cycle: { status: "ACTIVE" } },
        select: { cycleId: true, roles: true },
        take: 1,
      },
    },
  });
  if (!member || !member.active) return NO_ACCESS;
  const current = member.cycleMemberships[0];
  return {
    memberId: member.id,
    isAdmin: member.isAdmin,
    cycleId: current?.cycleId ?? null,
    roles: current?.roles ?? [],
  };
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
