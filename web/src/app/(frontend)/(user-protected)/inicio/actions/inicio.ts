import useSWR from "swr";
import { fetcher } from "@/lib/api-client";
import type { AtList } from "../../ats/actions/ats";

// Shape of GET /api/metrics/home (services/metrics/home.ts) and the CN agenda (GET /api/ats?meeting=).

export type NextWeek = { id: string; number: number; startsOn: string; endsOn: string; atTarget: number | null; companyTarget: number | null; allocated: number; toAllocate: number };
export type HomeData = {
  today: string;
  week: { id: string; number: number; startsOn: string; endsOn: string; atTarget: number | null; companyTarget: number | null; businessDaysLeft: number } | null;
  team?: { ats: number; missing: number | null };
  me?: { ats: number; companies: number; lateToday: number; resumptionsDue: number; sector: string | null; cadenceSector: string | null; companyTarget: number | null } | null;
  leadership?: {
    hunters: number; companies: number; companiesPerHunter: number | null; lateTouches: number; atsWithoutCard: number;
    meetings: { past: number; done: number; noShows: number }; reconciliation: number; nextWeek: NextWeek | null;
  } | null;
};
export type Agenda = AtList & { meetingWeek: { monday: string; sunday: string } };

export const useHome = () => useSWR<HomeData>("/api/metrics/home", fetcher);
export const useAgenda = (which: "this" | "next") => useSWR<Agenda>(`/api/ats?meeting=${which}`, fetcher);
