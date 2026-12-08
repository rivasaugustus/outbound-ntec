import useSWR from "swr";
import { api, fetcher } from "@/lib/api-client";
import type { AtStatus } from "@/generated/prisma/enums";

// Shapes returned by /api/conversations and /api/follow-ups (services/conversations). Dates are "YYYY-MM-DD".

export type FollowUp = { id: string; approachId: string; title: string; dueOn: string; doneAt: string | null; createdAt: string; late: boolean };
export type Conversation = {
  approachId: string; round: number;
  response: { respondedOn: string; originStep: number | null; via: string } | null;
  nextFollowUp: FollowUp | null; openFollowUps: number;
  contact: {
    id: string; name: string; jobTitle: string; headline: string; phone: string | null;
    company: { id: string; name: string } | null;
    persona: { id: string; label: string } | null; personaConfirmed: boolean;
  };
};
/** Board column "AT marcada": AT still scheduled or met in the last 14 days. `scheduledCurrent` is ISO. */
export type BookedItem = { approachId: string; name: string; company: string | null; at: { id: string; status: AtStatus; scheduledCurrent: string } };
export type ConversationList = { today: string; items: Conversation[]; lateFollowUps: number; booked: BookedItem[] };

export const useConversations = () => useSWR<ConversationList>("/api/conversations", fetcher);

export const closeConversation = (approachId: string) => api.post<{ closed: string }>(`/api/conversations/${approachId}/close`, {});
export const reopenConversation = (approachId: string) => api.post<{ reopened: string }>(`/api/conversations/${approachId}/reopen`, {});

export const createFollowUp = (input: { approachId: string; title: string; dueOn: string }) => api.post<FollowUp>("/api/follow-ups", input);
export const updateFollowUp = (id: string, patch: Partial<{ title: string; dueOn: string; done: boolean }>) => api.patch<FollowUp>(`/api/follow-ups/${id}`, patch);
export const deleteFollowUp = (id: string) => api.delete<{ deleted: string }>(`/api/follow-ups/${id}`);
