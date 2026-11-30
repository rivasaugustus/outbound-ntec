import useSWR from "swr";
import { api, fetcher } from "@/lib/api-client";

export type Allocation = {
  id: string; weekId: string; memberId: string; sectorId: string; subsectorId: string | null; experimentVariantId: string | null;
  member: { displayName: string }; sector: { name: string }; subsector: { name: string } | null;
};
export type SectorNode = { id: string; name: string; active: boolean; subsectors: { id: string; name: string; active: boolean }[] };

/** Allocations of several weeks at once (one request per week), keyed by week id. */
export const useAllocations = (weekIds: string[]) =>
  useSWR<Record<string, Allocation[]>>(weekIds.length ? ["allocations", ...weekIds] : null, async ([, ...ids]: string[]) => {
    const lists = await Promise.all(ids.map((id) => fetcher<Allocation[]>(`/api/weeks/${id}/allocations`)));
    return Object.fromEntries(ids.map((id, i) => [id, lists[i]]));
  });

export const useSectors = () => useSWR<SectorNode[]>("/api/sectors", fetcher);

export const setAllocation = (weekId: string, memberId: string, sectorId: string, subsectorId: string | null) =>
  api.put<Allocation>(`/api/weeks/${weekId}/allocations/${memberId}`, { sectorId, subsectorId });
export const removeAllocation = (weekId: string, memberId: string) => api.delete(`/api/weeks/${weekId}/allocations/${memberId}`);
export const copyAllocations = (weekId: string, fromWeekId: string) => api.post<Allocation[]>(`/api/weeks/${weekId}/allocations/copy`, { fromWeekId });
