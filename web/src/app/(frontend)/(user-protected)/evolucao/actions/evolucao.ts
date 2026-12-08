import useSWR from "swr";
import { fetcher } from "@/lib/api-client";

// Shape of GET /api/metrics/evolution (services/metrics/evolution.ts, A5b).

export type Rate = { n: number; d: number; pct: number | null };
export type EvoWeek = {
  weekId: string; number: number; startsOn: string; endsOn: string; partial: boolean;
  ats: number; atTarget: number | null; targetMet: boolean | null;
  companiesPerHunter: number | null; companyTarget: number | null;
  touches: number; onTime: Rate; lateOpen: number; replyRate: Rate; positiveToAt: Rate; advanced: number;
};
export type EvoHunter = { memberId: string; name: string; login: string | null; prospects: boolean; ats: number[]; companies: number[]; onTime: (number | null)[] };
export type Evolution = {
  today: string; cycle: { id: string; code: string; name: string } | null;
  summary?: { ats: number; perWeek: number | null; best: { number: number; ats: number } | null; targetMet: number; closedWithTarget: number };
  weeks: EvoWeek[]; hunters: EvoHunter[];
};

export const useEvolution = (cycleId?: string) => useSWR<Evolution>(`/api/metrics/evolution${cycleId ? `?cycleId=${cycleId}` : ""}`, fetcher);
