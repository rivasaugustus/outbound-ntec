import { ApiError, notFound } from "@/utils/api/server/apiError";

/** Who is acting: the caller's member id (null = user without a member record). */
export type Actor = { memberId: string | null };

/** Prospecting actions are the owner hunter's only (404 / 400 / 403). */
export function ownerOnly(a: { memberId: string } | null, actor: Actor, what = "Contato"): asserts a is { memberId: string } {
  if (!a) throw notFound(what);
  if (!actor.memberId) throw new ApiError(400, "Seu usuário não tem cadastro de pessoa: peça ao GC");
  if (a.memberId !== actor.memberId) throw new ApiError(403, "Este contato é de outro hunter");
}
