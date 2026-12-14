import useSWR from "swr";
import { fetcher } from "@/lib/api-client";
import type { AtSource, AtStatus } from "@/generated/prisma/enums";

// Shapes returned by /api/ats and /api/ats/:id (services/ats). Timestamps are ISO; week dates are date-only.

type Person = { id: string; displayName: string } | null;
export type AtItem = {
  id: string; type: "DIAGNOSTICO" | "APROFUNDAMENTO"; status: AtStatus; bookedAt: string; scheduledOriginal: string; scheduledCurrent: string;
  origin: string; prospectNameRaw: string; companyNameRaw: string | null; hunterRaw: string | null; cnRaw: string | null; channelRaw: string | null;
  approachId: string | null; externalSource: AtSource | null; pipedriveDealId: number | null; pipedriveStageId: number | null; stageName: string | null;
  hunter: Person; cn: Person; contact: { id: string; name: string; company: { id: string; name: string } | null } | null;
  reschedules: number; inQueue: boolean;
};
export type AtCounts = { booked: number; done: number; noShow: number; canceled: number; rescheduled: number; inQueue: number };
export type AtPeriod = {
  kind: "week" | "cycle"; cycle: { id: string; code: string; name: string };
  week: { number: number; startsOn: string; endsOn: string } | null;
} | null;
export type AtList = { today: string; period: AtPeriod; counts: AtCounts; items: AtItem[] };

export type AtEvent = {
  id: string; type: "BOOKED" | "RESCHEDULED" | "NO_SHOW" | "DONE" | "CANCELED" | "REOPENED" | "PIPEDRIVE_STAGE";
  occurredAt: string; previousScheduledFor: string | null; newScheduledFor: string | null; reason: string | null;
  author: string | null; origin: string; pipedriveStageId: number | null; stageName: string | null;
};
export type AtDetail = AtItem & { jobTitleRaw: string | null; events: AtEvent[]; pipedriveActivities: { kind: string; activityId: number }[] };

/** The header's cycle and week (app shell) drive the period, so the screen never disagrees with it. */
export function useAts(period: "week" | "cycle", ids: { cycleId?: string; weekId?: string }) {
  const q = new URLSearchParams({ period, ...(ids.cycleId && { cycleId: ids.cycleId }), ...(period === "week" && ids.weekId && { weekId: ids.weekId }) });
  return useSWR<AtList>(`/api/ats?${q}`, fetcher);
}
export const useAt = (id: string | null) => useSWR<AtDetail>(id ? `/api/ats/${id}` : null, fetcher);
