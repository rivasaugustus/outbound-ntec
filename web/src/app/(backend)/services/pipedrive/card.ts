import prisma from "@/backend/services/db";
import type { PdActivity } from "@/lib/outbound/pipedrive";
import { mirrorConfig } from "@/lib/outbound/pipedrive-mirror";
import type { AtSyncConfig, CardData, PdAtDeal, PdNote, PdOrg, PdPerson } from "@/lib/outbound/pipedrive-at";
import { pd, pdAll, pdV1All } from "./client";

// Read-only Pipedrive reads for the AT registration (plan 003): everything `marcarDoCard` needs about
// one card. Only GETs: the platform never writes to Pipedrive. Token: PIPEDRIVE_API_TOKEN (server only).
// Cost per card (Pipedrive token budget): deal 1, activities 10, notes 20 (v1), person 1, org 1;
// the deal fields (options of Hunter and Setor) are read once per run and shared.

type DealField = { field_code: string; options?: { id: number; label: string }[] | null };
export type FieldOptions = { hunter: Map<number, string>; sector: Map<number, string> };

/** YYYY-MM-DD from PIPEDRIVE_AT_AUTO_SINCE, or null (automatic registration off). */
export function autoSince(raw = process.env.PIPEDRIVE_AT_AUTO_SINCE): string | null {
  const t = raw?.trim();
  return t && /^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(Date.parse(t)) ? t : null;
}

/** org_config + the AT stage + the env flag. Without the AT stage nothing can be registered. */
export async function loadAtConfig(): Promise<AtSyncConfig> {
  const [org, stage] = await Promise.all([
    prisma.orgConfig.findUnique({ where: { id: 1 }, select: { pipedrivePipelineId: true, pipedriveLabelId: true, pipedriveFieldKeys: true } }),
    prisma.pipedriveStage.findFirst({ where: { funnelStage: "AT_DIAGNOSTICO_MARCADA" }, select: { stageId: true } }),
  ]);
  if (!stage) throw new Error("Etapa AT_DIAGNOSTICO_MARCADA não configurada em pipedrive_stage");
  const k = (org?.pipedriveFieldKeys ?? {}) as Record<string, unknown>;
  const s = (v: unknown) => (typeof v === "string" && v ? v : null);
  const channels: Record<number, string> = {};
  for (const [id, code] of Object.entries((k.suborigemChannels ?? {}) as Record<string, unknown>)) {
    if (/^\d+$/.test(id) && typeof code === "string") channels[Number(id)] = code;
  }
  return { ...mirrorConfig(org), atStageId: stage.stageId, suborigemField: s(k.suborigem), suborigemChannels: channels, sectorField: s(k.companySector), autoSince: autoSince() };
}

/** Options of the Hunter and Setor da Empresa fields (labels are read, never hard-coded). */
export async function fieldOptions(cfg: AtSyncConfig): Promise<FieldOptions> {
  const fields = await pd<DealField[]>("/dealFields?limit=500");
  const of = (code: string | null) => new Map((fields.find((f) => f.field_code === code)?.options ?? []).map((o) => [o.id, o.label]));
  return { hunter: of(cfg.hunterField), sector: of(cfg.sectorField) };
}

export const fetchDeal = (dealId: number) => pd<PdAtDeal>(`/deals/${dealId}`);
export const fetchActivities = async (dealId: number) => (await pdAll<PdActivity>(`/activities?deal_id=${dealId}`)) ?? [];
export const fetchNotes = async (dealId: number) => (await pdV1All<PdNote>(`/notes?deal_id=${dealId}&sort=add_time%20DESC`)) ?? [];

/** Everything about one card, given the deal already read. */
export async function fetchCard(deal: PdAtDeal, options: FieldOptions, cns: CardData["cns"]): Promise<CardData> {
  const [acts, notes, person, org] = await Promise.all([
    fetchActivities(deal.id),
    fetchNotes(deal.id),
    deal.person_id ? pd<PdPerson>(`/persons/${deal.person_id}`) : Promise.resolve(null),
    deal.org_id ? pd<PdOrg>(`/organizations/${deal.org_id}`) : Promise.resolve(null),
  ]);
  return { deal, person, org, notes, acts, hunterOptions: options.hunter, sectorOptions: options.sector, cns };
}

/** People who can be the card's CN: every member with a Pipedrive user id. */
export const cnCandidates = () =>
  prisma.member.findMany({ where: { pipedriveUserId: { not: null } }, select: { id: true, login: true, email: true, pipedriveUserId: true } });

/** Members for the Hunter field (by option id, then label as login, alias or e-mail), as the card copy does. */
export const hunterCandidates = () =>
  prisma.member.findMany({ select: { id: true, login: true, email: true, aliases: true, displayName: true, pipedriveHunterOptionId: true } });
