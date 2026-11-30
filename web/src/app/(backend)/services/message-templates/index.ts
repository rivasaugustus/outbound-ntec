import { randomUUID } from "node:crypto";
import prisma from "@/backend/services/db";
import type { ListTemplatesQuery, ResolveTemplatesQuery, SaveTemplateInput, TemplateHistoryQuery } from "@/backend/schemas";
import { ApiError, notFound } from "@/utils/api/server/apiError";
import { newTemplateCode, originOf, resolveTemplate } from "@/lib/outbound/templates";

// A text per (step, sector|subsector, persona, A/B variant). Editing never overwrites: it creates a
// new version and deactivates the old one (one active per combination: message_template_one_active),
// so each touch keeps the exact text it sent.

const include = {
  sector: { select: { id: true, name: true, parentId: true } },
  persona: { select: { id: true, code: true, label: true } },
  experimentVariant: { select: { id: true, label: true } },
} as const;

const nullable = (v: string | undefined) => (v === undefined ? undefined : v === "null" ? null : v);

export async function listTemplates(q: ListTemplatesQuery) {
  return prisma.messageTemplate.findMany({
    where: {
      step: q.step,
      sectorId: nullable(q.sectorId),
      personaId: nullable(q.personaId),
      experimentVariantId: nullable(q.experimentVariantId),
      ...(q.all === "true" ? {} : { active: true }),
    },
    orderBy: [{ step: "asc" }, { code: "asc" }, { version: "desc" }],
    include,
  });
}

const comboWhere = (c: { step: number; sectorId?: string | null; personaId?: string | null; experimentVariantId?: string | null }) => ({
  step: c.step,
  sectorId: c.sectorId ?? null,
  personaId: c.personaId ?? null,
  experimentVariantId: c.experimentVariantId ?? null,
});

/** All versions of one combination, newest first, with how many touches used each. */
export async function templateHistory(q: TemplateHistoryQuery) {
  const rows = await prisma.messageTemplate.findMany({
    where: comboWhere(q),
    orderBy: { version: "desc" },
    include: { _count: { select: { touches: true } } },
  });
  return rows.map(({ _count, ...t }) => ({ ...t, touches: _count.touches }));
}

async function assertKeys(input: SaveTemplateInput) {
  const [step, sector, persona, variant] = await Promise.all([
    prisma.cadenceStep.findUnique({ where: { step: input.step }, select: { channel: true } }),
    input.sectorId ? prisma.sector.findUnique({ where: { id: input.sectorId }, select: { id: true } }) : true,
    input.personaId ? prisma.persona.findUnique({ where: { id: input.personaId }, select: { id: true } }) : true,
    input.experimentVariantId ? prisma.experimentVariant.findUnique({ where: { id: input.experimentVariantId }, select: { id: true } }) : true,
  ]);
  if (!step) throw new ApiError(400, "Passo da cadência não existe");
  if (!sector) throw notFound("Setor");
  if (!persona) throw notFound("Persona");
  if (!variant) throw notFound("Variante");
  return step;
}

/** "Salvar como vN": new version of the combination's text (v1 with a new code when it had none). */
export async function saveTemplate(input: SaveTemplateInput) {
  const { channel } = await assertKeys(input);
  const where = comboWhere(input);
  return prisma.$transaction(async (tx) => {
    const latest = await tx.messageTemplate.findFirst({ where, orderBy: { version: "desc" }, select: { code: true, version: true, body: true, active: true } });
    if (latest?.active && latest.body === input.body) return tx.messageTemplate.findFirstOrThrow({ where: { ...where, active: true }, include });
    await tx.messageTemplate.updateMany({ where: { ...where, active: true }, data: { active: false } });
    return tx.messageTemplate.create({
      data: {
        ...where,
        body: input.body,
        code: latest?.code ?? newTemplateCode(channel, input.step, randomUUID().slice(0, 8)),
        version: (latest?.version ?? 0) + 1,
        active: true,
      },
      include,
    });
  });
}

/** Stop using a combination's own text (it falls back to the inherited one). History stays. */
export async function deactivateTemplate(id: string) {
  const t = await prisma.messageTemplate.findUnique({ where: { id }, select: { sectorId: true, personaId: true, experimentVariantId: true, active: true } });
  if (!t) throw notFound("Modelo");
  if (!t.sectorId && !t.personaId && !t.experimentVariantId) {
    throw new ApiError(409, "O texto padrão do passo não pode ser desativado: edite-o (cria uma nova versão)");
  }
  return prisma.messageTemplate.update({ where: { id }, data: { active: false }, include });
}

/** For each active step, the text a contact with these keys gets and where it comes from. */
export async function resolveTemplates(q: ResolveTemplatesQuery) {
  const contact = {
    sectorId: q.sectorId ?? null,
    subsectorId: q.subsectorId ?? null,
    personaId: q.personaId ?? null,
    experimentVariantId: q.experimentVariantId ?? null,
  };
  const [steps, templates] = await Promise.all([
    prisma.cadenceStep.findMany({ where: { active: true }, orderBy: { step: "asc" } }),
    prisma.messageTemplate.findMany({ where: { active: true }, include }),
  ]);
  return steps.map((s) => {
    const t = resolveTemplate(templates.filter((x) => x.step === s.step), contact);
    return { step: s, template: t, origin: t ? originOf(t, contact) : null };
  });
}
