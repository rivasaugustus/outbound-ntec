import useSWR, { mutate } from "swr";
import { api, fetcher } from "@/lib/api-client";
import type { AtSyncState } from "@/generated/prisma/enums";
import { QUEUE_KEY } from "./reconciliation";

// Shapes of /api/pipedrive/ats (plan 003: ATs registered from Pipedrive), services/pipedrive/at-sync.ts.

export type SyncCard = {
  dealId: number; state: AtSyncState; reason: string | null; issues: string[]; attempts: number; firstSeenAt: string; lastTriedAt: string;
  at: { id: string; prospectNameRaw: string; companyNameRaw: string; scheduledCurrent: string; hunterId: string | null } | null;
};
export type SyncRun = { kind: string; startedAt: string; finishedAt: string | null; processed: number; registered: number; pending: number; errors: number; error: string | null };
export type AtSyncStatus = { autoSince: string | null; lastWebhookAt: string | null; lastRun: SyncRun | null; cards: SyncCard[] };
export type ProcessResult = { deal: number; state: AtSyncState | "SKIPPED"; reason?: string | null; issues?: string[] };
export type RunResult = { enabled: boolean; processed: number; registered: number; pending: number; errors: number; remaining: number };

export const AT_SYNC_KEY = "/api/pipedrive/ats";
export const useAtSync = () => useSWR<AtSyncStatus>(AT_SYNC_KEY, fetcher);

/** After a run or a reprocess: the panel and the queue (a new AT without hunter lands there). */
const refresh = () => Promise.all([mutate(AT_SYNC_KEY), mutate(QUEUE_KEY)]);

export const runNow = async () => { const r = await api.post<RunResult>(AT_SYNC_KEY); await refresh(); return r; };
export const reprocessCard = async (dealId: number) => { const r = await api.post<ProcessResult>(`${AT_SYNC_KEY}/${dealId}`); await refresh(); return r; };
