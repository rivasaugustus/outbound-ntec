import { atTask, isoFromPipedrive, taskTime, type PdActivity } from "./pipedrive";
import { hunterMember, isOutboundCard, optionId, type MirrorConfig, type MirrorMember, type Options, type PdCard } from "./pipedrive-mirror";

// ATs from the Pipedrive cards (user decision 2026-12-14): the criar-card skill creates the outbound
// card with its tasks, and the app imports it every 15 min (GitHub Actions → /api/public/pipedrive/importar).
// Pure rules here; the service fetches and writes. A card becomes an AT once: outbound NTec card,
// created on or after org_config.atImportFrom, no AT with that card yet, and an "AT - …" task with a date.

/** Company and prospect from the card title "{Empresa} - {Prospect}" (the skill's format); no " - " → the whole title for both. */
export function titleParts(title: string | null | undefined): { company: string; prospect: string } {
  const t = (title ?? "").trim();
  const i = t.lastIndexOf(" - ");
  return i > 0 ? { company: t.slice(0, i).trim(), prospect: t.slice(i + 3).trim() } : { company: t, prospect: t };
}

/** Outbound card created on or after `since` that has no AT yet. */
export function importableCard(d: PdCard, cfg: MirrorConfig, since: Date | null, hasAt: boolean): boolean {
  if (hasAt || !since || !isOutboundCard(d, cfg)) return false;
  const added = isoFromPipedrive(d.add_time);
  return !!added && new Date(added) >= since;
}

const TP = /^\s*(E-?mail|LinkedIn|WhatsApp|Instagram|Cold\s*call)\s*[-–—]\s*TP\s*([134])\b/i;
const newest = (l: readonly PdActivity[]) => [...l].sort((a, b) => (b.add_time ?? "").localeCompare(a.add_time ?? "") || b.id - a.id)[0] ?? null;

/** The skill's warm-up tasks ("{canal} - TP1/TP3/TP4"): the newest of each, and the channel they name. */
export function warmUpTasks(acts: readonly PdActivity[]): { tasks: { kind: string; activityId: number }[]; channel: string | null } {
  const live = acts.filter((a) => !a.is_deleted);
  const tasks: { kind: string; activityId: number }[] = [];
  let channel: string | null = null;
  for (const n of ["1", "3", "4"]) {
    const t = newest(live.filter((a) => TP.exec(a.subject ?? "")?.[2] === n));
    if (!t) continue;
    tasks.push({ kind: `tp${n}`, activityId: t.id });
    channel ??= TP.exec(t.subject ?? "")![1];
  }
  return { tasks, channel };
}

/** The "@login" at the end of the AT task subject ("AT - 10h @joao.silva"). */
export const subjectLogin = (subject: string | null | undefined) => /@([\w.-]+)/.exec(subject ?? "")?.[1] ?? null;

/** Pipedrive users by id (v1 /users): name and e-mail. */
export type PdOwners = ReadonlyMap<number, { name: string; email: string | null }>;

/**
 * The AT's CN: the card's owner (the criar-card skill sets owner_id = CN on the card). Member by the
 * Pipedrive user id saved on it, else by the owner's e-mail; cnRaw = the owner's name (or "#id"), so
 * an unmatched owner still shows who it was. No owner → both null.
 */
export function cnMember(ownerId: number | null | undefined, owners: PdOwners, members: readonly MirrorMember[]): { cnId: string | null; cnRaw: string | null } {
  if (ownerId == null) return { cnId: null, cnRaw: null };
  const owner = owners.get(ownerId);
  const byId = members.find((m) => m.pipedriveUserId === ownerId);
  const email = owner?.email?.trim().toLowerCase();
  const byEmail = email ? members.filter((m) => m.email.toLowerCase() === email) : [];
  const cnId = byId?.id ?? (byEmail.length === 1 ? byEmail[0].id : null);
  return { cnId, cnRaw: owner?.name?.trim() || `#${ownerId}` };
}

export type CardAt = {
  bookedAt: Date; scheduled: Date; hunterId: string | null; hunterRaw: string | null; cnId: string | null; cnRaw: string | null; company: string; prospect: string; channel: string | null;
  personId: number | null; orgId: number | null; stageId: number; tasks: { kind: string; activityId: number }[];
};

/**
 * The AT a card becomes, or why it waits: no "AT - …" task with a date yet (the skill creates it
 * right after the card, so the next run gets it). Hunter: the card's Hunter field, else the
 * "@login" of the AT task; no member → null (reconciliation queue). CN: the card's owner (cnMember).
 */
export function atFromCard(
  d: PdCard, acts: readonly PdActivity[], cfg: MirrorConfig, hunterOptions: Options, members: readonly MirrorMember[],
  timezone = "America/Sao_Paulo", owners: PdOwners = new Map(),
): { at: CardAt } | { wait: string } {
  const task = atTask(acts, null);
  const bookedAt = new Date(isoFromPipedrive(d.add_time) ?? Date.now());
  const when = task ? taskTime(task, bookedAt, timezone) : null;
  if (!task || !when) return { wait: "sem task da AT com data" };
  const option = cfg.hunterField ? optionId(d.custom_fields?.[cfg.hunterField]) : null;
  const rawLabel = option === null ? null : hunterOptions.get(option) ?? null;
  const label = rawLabel && !/^\s*nenhum\s*$/i.test(rawLabel) ? rawLabel : null;
  const login = subjectLogin(task.subject);
  const byField = hunterMember(option, label, members);
  const hunterId = byField ?? hunterMember(null, login, members);
  const { company, prospect } = titleParts(d.title);
  const warm = warmUpTasks(acts);
  return {
    at: {
      bookedAt, scheduled: new Date(when), hunterId, hunterRaw: byField ? label : login ?? label, ...cnMember(d.owner_id, owners, members), company, prospect, channel: warm.channel,
      personId: d.person_id ?? null, orgId: d.org_id ?? null, stageId: d.stage_id, tasks: [{ kind: "at", activityId: task.id }, ...warm.tasks],
    },
  };
}
