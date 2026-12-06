import useSWR from "swr";
import { api, fetcher } from "@/lib/api-client";
import type { HunterScoreConfig } from "@/lib/outbound/hunter-score";

// Shape of GET /api/metrics/competition (services/metrics/competition.ts, A5c).

export type Counts = { M: number; C: number; R: number; A: number; P: number };
export type WeekRow = Counts & { position: number; memberId: string; name: string; login: string | null; noShows: number; points: number; rawRate: number | null; smoothedRate: number; f: number; score: number };
export type CompetitionWeek = { weekId: string; number: number; monday: string; sunday: string; partial: boolean; pending: number; winner: WeekRow | null; ranking: WeekRow[] };
export type CycleRow = Counts & { position: number; memberId: string; name: string; login: string | null; noShows: number; points: number; score: number; weeks: number; weeksWon: number };
export type Competition = {
  today: string;
  cycle: { id: string; code: string; name: string; kind: "CYCLE" | "HACKATHON" } | null;
  config: HunterScoreConfig;
  weeks: CompetitionWeek[];
  ranking: CycleRow[];
};

export const useCompetition = (cycleId?: string) => useSWR<Competition>(`/api/metrics/competition${cycleId ? `?cycleId=${cycleId}` : ""}`, fetcher);

/** LO only (CONFIGURATORS): saves the whole set of constants. */
export const saveScoreConfig = (config: HunterScoreConfig) => api.put<HunterScoreConfig>("/api/metrics/hunter-week/config", config);
