import useSWR, { mutate } from "swr";
import { api, fetcher } from "@/lib/api-client";
import type { ApproachStatus, AtSource } from "@/generated/prisma/enums";
import type { AtItem } from "@/frontend/(user-protected)/ats/actions/ats";
import { RECONCILIATION_COUNT_KEY } from "@/components/app/shell/useNavCounts";

// Shapes returned by /api/ats/reconciliation, /api/ats/approaches and the link / hunter routes (services/ats).

export type Candidate = { approachId: string; memberId: string; hunter: string; status: ApproachStatus; contactName: string; companyName: string | null };
export type Suggestion = Candidate & { score: number; level: "alta" | "média" | "baixa" };
export type QueueItem = Omit<AtItem, "stageName"> & { suggestions: Suggestion[] };
export type Queue = { items: QueueItem[]; total: number };

export const QUEUE_KEY = "/api/ats/reconciliation";
export const useReconciliation = () => useSWR<Queue>(QUEUE_KEY, fetcher);
export const useApproachSearch = (q: string) => useSWR<Candidate[]>(q.trim().length >= 2 ? `/api/ats/approaches?q=${encodeURIComponent(q.trim())}` : null, fetcher);

/** After a change: the queue and the sidebar count. */
export const refreshQueue = () => Promise.all([mutate(QUEUE_KEY), mutate(RECONCILIATION_COUNT_KEY)]);

export const linkAt = (atId: string, approachId: string) => api.post<{ reconciled: string; approachId: string }>(`/api/ats/${atId}/reconcile`, { approachId });
export const markAtExternal = (atId: string, source: AtSource) => api.post<{ id: string; externalSource: AtSource }>(`/api/ats/${atId}/external`, { source });
export const setAtHunter = (atId: string, memberId: string) => api.patch<{ id: string; hunterId: string }>(`/api/ats/${atId}/hunter`, { memberId });
