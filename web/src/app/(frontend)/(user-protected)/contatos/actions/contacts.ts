import useSWR from "swr";
import { api, fetcher } from "@/lib/api-client";
import type { ApproachStatus, Channel, ResponseKind } from "@/generated/prisma/enums";
import { contactsQuery, type ContactFilters } from "../_utils/contacts";
import type { Prospection } from "@/frontend/(user-protected)/empresas/actions/companies";

// Shapes returned by /api/contacts (services/contacts/list.ts `toItem`). Dates are ISO strings.

export type ContactTouch = { step: number; round: number; skipped: boolean; isLate: boolean; sentOn: string | null };
export type ContactItem = {
  id: string; status: ApproachStatus; currentRound: number; connectedOn: string | null; cadenceStartOn: string | null; importedAt: string;
  week: { id: string; number: number } | null;
  member: { id: string; displayName: string };
  contact: {
    id: string; name: string; jobTitle: string; headline: string; phone: string | null; noWhatsapp: boolean;
    company: { id: string; name: string; sector: { name: string }; subsector: { name: string } | null } | null;
    persona: { id: string; label: string } | null; personaConfirmed: boolean;
  };
  touches: ContactTouch[];
  response: { kind: ResponseKind; respondedOn: string; originStep: number | null; round: number } | null;
  pendingResumption: { resumeOn: string } | null;
  /** Next touch (in cadence only), from the cadence engine. `plannedOn` is "YYYY-MM-DD". */
  next: { step: number; label: string; channel: Channel; plannedOn: string; late: boolean } | null;
  /** due steps from the engine, one per track (B10b) */
  dueSteps: { step: number; late: boolean }[];
  flags: string[];
};
export type ContactPage = { total: number; page: number; pageSize: number; items: ContactItem[] };

export type ContactHistory = {
  closeReason: string | null;
  cycle: { code: string };
  touches: { step: number; round: number; channel: Channel; plannedOn: string; sentOn: string | null; isLate: boolean; skipped: boolean; template: { code: string; version: number } | null }[];
  responses: { kind: ResponseKind; respondedOn: string; originStep: number | null; round: number }[];
  resumptions: { resumeOn: string; reason: string | null; createdAt: string; resumedAt: string | null; startedRound: number | null }[];
  followUps: { id: string; title: string; dueOn: string; doneAt: string | null }[];
};
export type OtherApproach = { id: string; status: ApproachStatus; importedAt: string; closedAt: string | null; cycle: { code: string }; member: { displayName: string }; _count: { touches: number } };
/** `today` = the server's; `canReply` = this user may "Registrar resposta" on it (B4c). */
export type ContactDetail = ContactItem & { today: string; canReply: boolean; history: ContactHistory; otherApproaches: OtherApproach[] };

export type ContactPatch = Partial<{ name: string; jobTitle: string; phone: string | null; companyId: string | null; personaId: string | null; noWhatsapp: boolean }>;

/** Cap of "Selecionar todos do filtro" and of one discard (schema + /ids). */
export const SELECT_ALL_CAP = 1000;

export const useContacts = (f: ContactFilters, page: number, pageSize: number) =>
  useSWR<ContactPage>(`/api/contacts?${contactsQuery(f, page, pageSize)}`, fetcher, { keepPreviousData: true });
export const fetchContactIds = (f: ContactFilters) => api.get<string[]>(`/api/contacts/ids?${contactsQuery(f)}`);
export const useContactDetail = (approachId: string | null) => useSWR<ContactDetail>(approachId ? `/api/contacts/${approachId}` : null, fetcher);
export const updateContact = (approachId: string, data: ContactPatch) => api.patch<ContactDetail>(`/api/contacts/${approachId}`, data);
export const discardContacts = (approachIds: string[]) => api.post<{ discarded: string[]; skipped: number }>("/api/contacts/discard", { approachIds });
export const markFirstTouchSent = (approachIds: string[]) => api.post<{ marked: string[]; skipped: number; step: string | null }>("/api/touches/first-step", { approachIds });
export type StartCadenceResult = { started: number; noCompany: number; blocked: number; skipped: number };
export const startCadence = (approachIds: string[]) => api.post<StartCadenceResult>("/api/contacts/start-cadence", { approachIds });
export const restoreContacts = (approachIds: string[]) => api.post<{ restored: number }>("/api/contacts/restore", { approachIds });

/** Companies the approach's hunter may give a contact (their prospections), for the drawer. */
export const useHunterCompanies = (memberId: string | null) =>
  useSWR<Prospection[]>(memberId ? `/api/companies?memberId=${memberId}` : null, fetcher);
