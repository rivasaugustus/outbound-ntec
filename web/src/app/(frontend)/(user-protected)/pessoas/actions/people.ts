import useSWR from "swr";
import { api, fetcher } from "@/lib/api-client";
import type { Role } from "@/generated/prisma/enums";

export type Person = {
  id: string; email: string; displayName: string; messageName: string | null; login: string | null;
  pipedriveUserId: number | null; pipedriveHunterOptionId: number | null;
  isAdmin: boolean; active: boolean; roles: Role[]; hasLoggedIn: boolean; lastSeenAt: string | null;
};
export type PeopleResponse = { cycle: { id: string; code: string; status: string }; members: Person[] };

export const usePeople = (cycleId: string | null) => useSWR<PeopleResponse>(cycleId ? `/api/members?cycleId=${cycleId}` : null, fetcher);

export type NewPerson = { displayName: string; email: string; roles: Role[]; cycleId: string };
export const createPerson = (p: NewPerson) => api.post<Person>("/api/members", p);
export const setRoles = (id: string, roles: Role[], cycleId: string) => api.put(`/api/members/${id}/roles`, { roles, cycleId });
export const updatePerson = (id: string, data: Partial<Pick<Person, "active" | "pipedriveUserId" | "pipedriveHunterOptionId" | "login" | "messageName">>) =>
  api.patch<Person>(`/api/members/${id}`, data);
