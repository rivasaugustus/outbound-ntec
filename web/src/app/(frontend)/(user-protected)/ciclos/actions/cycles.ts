import useSWR from "swr";
import { api, fetcher } from "@/lib/api-client";
import type { CycleDetail, CyclePerson, CycleRow, Week } from "./types";

// Reads (SWR) and mutations (plain fetch) for Ciclos e semanas. After a mutation, call the hook's mutate().

export const useCycles = () => useSWR<CycleRow[]>("/api/cycles", fetcher);
export const useCycle = (id: string | null) => useSWR<CycleDetail>(id ? `/api/cycles/${id}` : null, fetcher);
export const useCyclePeople = (id: string | null) => useSWR<CyclePerson[]>(id ? `/api/cycles/${id}/members` : null, fetcher);

export type NewCycle = { code: string; name: string; kind: "CYCLE" | "HACKATHON"; startsOn: string; endsOn: string | null };
export const createCycle = (data: NewCycle) => api.post<CycleRow>("/api/cycles", data);
export const activateCycle = (id: string) => api.post(`/api/cycles/${id}/activate`);
export const closeCycle = (id: string) => api.post(`/api/cycles/${id}/close`);
export const deleteCycle = (id: string) => api.delete(`/api/cycles/${id}`);

export type WeekFields = { startsOn: string; endsOn: string; meetingOn: string | null; companyTarget: number | null; atTarget: number | null };
export const createWeek = (cycleId: string, data: WeekFields) => api.post<Week>(`/api/cycles/${cycleId}/weeks`, data);
export const updateWeek = (id: string, data: Partial<WeekFields>) => api.patch<Week>(`/api/weeks/${id}`, data);
