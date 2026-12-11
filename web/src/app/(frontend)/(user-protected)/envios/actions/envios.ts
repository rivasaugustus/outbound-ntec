import useSWR from "swr";
import { api, fetcher } from "@/lib/api-client";
import type { Channel, ResponseKind } from "@/generated/prisma/enums";
import type { Values } from "@/lib/outbound/message";

// Shapes returned by /api/touches/queue (services/queue/index.ts). Dates are "YYYY-MM-DD".

export type StepState = "sent" | "skipped" | "not_applicable" | "next" | "upcoming";
export type TrackStep = { step: number; label: string; state: StepState; late: boolean; sentOn: string | null };
export type ItemMessage = { templateId: string; code: string; version: number; body: string; values: Values; manual: string[]; missing: string[] } | null;
export type QueueItem = {
  approachId: string; round: number; step: number; label: string; channel: Channel; plannedOn: string; late: boolean;
  track: TrackStep[];
  contact: {
    id: string; name: string; jobTitle: string; headline: string; phone: string | null; linkedinUrl: string | null; noWhatsapp: boolean;
    company: { id: string; name: string; sector: string; subsector: string | null } | null;
    persona: { id: string; label: string } | null; personaConfirmed: boolean;
  };
  message?: ItemMessage;
};
export type QueueStep = { step: number; label: string; channel: Channel };
export type StepCount = { step: number; label: string; count: number; late: number };
export type DoneTouch = { touchId: string; approachId: string; name: string; step: number; round: number; isLate: boolean };

export type QueueToday = {
  mode: "today"; date: string; today: string; steps: QueueStep[]; items: QueueItem[];
  progress: { done: number; pending: number; late: number; total: number }; withMissingData: number; doneToday: DoneTouch[];
};
export type QueueHistory = { mode: "history"; date: string; today: string; steps: QueueStep[]; byStep: StepCount[]; sent: number; late: number };
export type QueueForecast = { mode: "forecast"; date: string; today: string; steps: QueueStep[]; byStep: StepCount[]; total: number };
export type Queue = QueueToday | QueueHistory | QueueForecast;

/** `date` null = today (the server's). */
export const useQueue = (date: string | null) => useSWR<Queue>(`/api/touches/queue${date ? `?date=${date}` : ""}`, fetcher, { keepPreviousData: true });

export const markSent = (approachId: string, step: number) =>
  api.post<{ touch: { id: string }; finished: boolean; next: { label: string; plannedOn: string } | null }>("/api/touches", { approachId, step });
export const undoTouch = (touchId: string) => api.delete<{ undone: string; reopened: boolean }>(`/api/touches/${touchId}`);

export type ResponseInput = { approachId: string; kind: ResponseKind; respondedOn: string; originStep: number };
export const createResponse = (input: ResponseInput) => api.post<{ response: { id: string }; status: string }>("/api/responses", input);
export const undoResponse = (id: string) => api.delete<{ undone: string; status: string }>(`/api/responses/${id}`);

export const createResumption = (approachId: string, resumeOn: string, reason: string | null) =>
  api.post<{ resumption: { id: string; resumeOn: string }; updated: boolean }>("/api/resumptions", { approachId, resumeOn, reason });
