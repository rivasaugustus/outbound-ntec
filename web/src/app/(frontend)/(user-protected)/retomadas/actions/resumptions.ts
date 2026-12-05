import useSWR from "swr";
import { api, fetcher } from "@/lib/api-client";

// Shapes returned by /api/resumptions (services/resumptions). Dates are "YYYY-MM-DD".

export type DueResumption = {
  id: string; resumeOn: string; reason: string | null; scheduledAt: string; lateDays: number;
  approachId: string; round: number; finished: boolean;
  lastTouch: { step: number; round: number; label: string; sentOn: string } | null;
  contact: {
    id: string; name: string; jobTitle: string; headline: string; phone: string | null;
    company: { id: string; name: string; sector: string; subsector: string | null } | null;
    persona: { id: string; label: string } | null; personaConfirmed: boolean;
  };
};

export const useDueResumptions = () => useSWR<{ today: string; items: DueResumption[] }>("/api/resumptions", fetcher);

const act = (id: string, body: object) => api.patch<{ action: string; round?: number; reopened?: boolean }>(`/api/resumptions/${id}`, body);
export const restartCadence = (id: string) => act(id, { action: "restart" });
export const rescheduleResumption = (id: string, resumeOn: string) => act(id, { action: "reschedule", resumeOn });
export const closeResumption = (id: string) => act(id, { action: "close" });
export const reopenResumption = (id: string) => act(id, { action: "reopen" });
