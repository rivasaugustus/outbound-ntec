import { isoFromPipedrive, type PdActivity } from "./pipedrive";

// Copy of the Pipedrive cards for the dashboards (A4c), ported from the old app
// (siteProspec-o src/lib/espelhoPipedrive.ts, with its tests). Pure rules: which cards count, the
// rows for pd_deal / pd_deal_stage / pd_task, and when a card must be copied again. Field keys and
// ids come from org_config (they were constants in the old app).

/** Card as API v2 returns it (only what the copy uses). */
export type PdCard = {
  id: number; title?: string | null; pipeline_id?: number | null; stage_id: number; status: string;
  value?: number | null; currency?: string | null; lost_reason?: string | null;
  add_time?: string | null; update_time?: string | null; stage_change_time?: string | null; won_time?: string | null; lost_time?: string | null;
  owner_id?: number | null; person_id?: number | null; org_id?: number | null; label_ids?: number[] | null; custom_fields?: Record<string, unknown> | null;
};

/** Item of the card's history (API v1 `/deals/{id}/flow`). */
export type PdFlow = {
  object?: string; timestamp?: string;
  data?: { field_key?: string; old_value?: string | number | null; new_value?: string | number | null; log_time?: string } | null;
};

/** What the copy needs from org_config. */
export type MirrorConfig = {
  pipelineId: number | null; labelId: number | null;
  hunterField: string | null; entryChannelField: string | null; outboundOption: number | null; companySizeField: string | null; personJobTitleField: string | null;
};

export function mirrorConfig(org: { pipedrivePipelineId: number | null; pipedriveLabelId: number | null; pipedriveFieldKeys: unknown } | null): MirrorConfig {
  const k = (org?.pipedriveFieldKeys ?? {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" && v ? v : null);
  return {
    pipelineId: org?.pipedrivePipelineId ?? null, labelId: org?.pipedriveLabelId ?? null,
    hunterField: str(k.hunter), entryChannelField: str(k.entryChannel), outboundOption: typeof k.entryChannelOutboundOption === "number" ? k.entryChannelOutboundOption : null,
    companySizeField: str(k.companySize), personJobTitleField: str(k.personJobTitle),
  };
}

/** Option id of a select field (some answers bring `{ id, label }`). */
export function optionId(v: unknown): number | null {
  if (typeof v === "number") return v;
  if (typeof v === "string" && /^\d+$/.test(v)) return Number(v);
  if (v && typeof v === "object" && "id" in v && typeof (v as { id: unknown }).id === "number") return (v as { id: number }).id;
  return null;
}

/** Outbound NTec card: the NTec pipeline, the NTec label and Canal de Entrada "Outbound". */
export function isOutboundCard(d: PdCard, cfg: MirrorConfig): boolean {
  if (cfg.pipelineId === null || cfg.labelId === null || !cfg.entryChannelField || cfg.outboundOption === null) return false;
  return d.pipeline_id === cfg.pipelineId && (d.label_ids ?? []).includes(cfg.labelId) && optionId(d.custom_fields?.[cfg.entryChannelField]) === cfg.outboundOption;
}

/** Changed since the last copy (or never copied)? */
export function needsCopy(d: Pick<PdCard, "update_time">, copy: { updateTime: Date | null } | undefined): boolean {
  if (!copy) return true;
  return isoFromPipedrive(d.update_time) !== (copy.updateTime?.toISOString() ?? null);
}

export type Options = ReadonlyMap<number, string>;
export type MirrorMember = { id: string; login: string | null; email: string; aliases: string[]; displayName: string; pipedriveHunterOptionId: number | null; pipedriveUserId?: number | null };

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Member of the card's Hunter field: by the option id saved on the member, else the option's label
 * as login, alias / name (dots as spaces) or e-mail prefix, like the card import. "Nenhum" or ambiguous → null.
 * Inactive members count on purpose (the card import too): old cards belong to past hunters.
 */
export function hunterMember(option: number | null, label: string | null, members: readonly MirrorMember[]): string | null {
  if (option != null) {
    const byOption = members.find((m) => m.pipedriveHunterOptionId === option);
    if (byOption) return byOption.id;
  }
  const l = label?.trim();
  if (!l || fold(l) === "nenhum") return null;
  const byLogin = members.find((m) => m.login && fold(m.login) === fold(l));
  if (byLogin) return byLogin.id;
  const spaced = fold(l.replace(/\./g, " "));
  const byAlias = members.filter((m) => [...m.aliases, m.displayName].some((a) => fold(a) === spaced));
  if (byAlias.length === 1) return byAlias[0].id;
  const byEmail = members.filter((m) => m.email.toLowerCase().split("@")[0] === l.toLowerCase());
  return byEmail.length === 1 ? byEmail[0].id : null;
}

const STATUS = { open: "OPEN", won: "WON", lost: "LOST", deleted: "DELETED" } as const;
const date = (t: string | null | undefined) => { const iso = isoFromPipedrive(t); return iso ? new Date(iso) : null; };

/** Row of pd_deal. */
export function dealRow(
  d: PdCard, cfg: MirrorConfig, opts: { hunter: Options; channel: Options; size: Options }, members: readonly MirrorMember[], jobTitle: string | null, now: Date,
) {
  const field = (key: string | null) => (key ? optionId(d.custom_fields?.[key]) : null);
  const label = (m: Options, key: string | null) => { const id = field(key); return id === null ? null : m.get(id) ?? null; };
  const hunterOption = field(cfg.hunterField);
  const hunterLabel = label(opts.hunter, cfg.hunterField);
  return {
    dealId: d.id, title: d.title ?? "", status: STATUS[d.status as keyof typeof STATUS] ?? "OPEN",
    pipelineId: d.pipeline_id ?? null, stageId: d.stage_id, orgId: d.org_id ?? null, personId: d.person_id ?? null,
    memberId: hunterMember(hunterOption, hunterLabel, members), hunterOptionId: hunterOption, hunterRaw: hunterLabel,
    isOutbound: isOutboundCard(d, cfg), entryChannel: label(opts.channel, cfg.entryChannelField), jobTitle: jobTitle?.trim() || null,
    companySize: label(opts.size, cfg.companySizeField), labels: d.label_ids ?? [], value: d.value ?? null, currency: d.currency ?? null,
    lostReason: d.lost_reason?.trim() || null, addTime: date(d.add_time), stageChangeTime: date(d.stage_change_time),
    wonTime: date(d.won_time), lostTime: date(d.lost_time), updateTime: date(d.update_time), syncedAt: now,
  };
}

export type StageVisit = { stageId: number; enteredAt: Date; leftAt: Date | null };

/**
 * The card's passes through the stages, from the stage_id changes in its history. The first stage
 * starts when the card was created (the one before the first change, or the current one if it never
 * changed); the last one stays open (leftAt null), even when the card is won or lost.
 */
export function stagesFromFlow(d: Pick<PdCard, "stage_id" | "add_time">, flow: readonly PdFlow[]): StageVisit[] {
  const changes = flow
    .filter((f) => f.object === "dealChange" && f.data?.field_key === "stage_id")
    .map((f) => ({ from: Number(f.data!.old_value), to: Number(f.data!.new_value), when: isoFromPipedrive(f.data!.log_time ?? f.timestamp) }))
    .filter((m): m is { from: number; to: number; when: string } => !!m.when && Number.isFinite(m.to))
    .sort((a, b) => a.when.localeCompare(b.when));
  const start = isoFromPipedrive(d.add_time) ?? changes[0]?.when ?? new Date(0).toISOString();
  const first = changes.length && Number.isFinite(changes[0].from) ? changes[0].from : d.stage_id;
  const out: { stageId: number; enteredAt: string; leftAt: string | null }[] = [{ stageId: first, enteredAt: start, leftAt: null }];
  for (const m of changes) {
    const cur = out[out.length - 1];
    if (m.to === cur.stageId) continue;
    const when = m.when < cur.enteredAt ? cur.enteredAt : m.when;
    cur.leftAt = when;
    out.push({ stageId: m.to, enteredAt: when, leftAt: null });
  }
  // two rows with the same stage and entry would break the key: the newest wins
  const seen = new Set<string>();
  return out.reverse().filter((e) => { const k = `${e.enteredAt}|${e.stageId}`; if (seen.has(k)) return false; seen.add(k); return true; }).reverse()
    .map((e) => ({ stageId: e.stageId, enteredAt: new Date(e.enteredAt), leftAt: e.leftAt ? new Date(e.leftAt) : null }));
}

/** Row of pd_task (deleted tasks are left out). The task's member is the card's hunter, as before. */
export function taskRow(a: PdActivity, dealId: number, memberId: string | null) {
  if (a.is_deleted) return null;
  const due = a.due_date?.slice(0, 10);
  return {
    activityId: a.id, dealId, memberId, subject: a.subject ?? "", type: a.type ?? null,
    dueDate: due && /^\d{4}-\d{2}-\d{2}$/.test(due) ? new Date(`${due}T00:00:00.000Z`) : null,
    done: !!a.done, addTime: date(a.add_time), markedAsDoneTime: date(a.marked_as_done_time),
  };
}
