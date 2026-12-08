import useSWR from "swr";
import { fetcher } from "@/lib/api-client";
import type { GoalSignal } from "@/lib/goal-signal";

// Shape of GET /api/metrics/week (services/metrics, A5a). Dates are date-only strings.

export type Rate = { n: number; d: number; pct: number | null };
export type Pace = {
  done: number; target: number | null; missing: number | null; elapsed: number; left: number;
  perDay: number | null; neededPerDay: number | null; projected: number; signal: GoalSignal | null;
};
export type PanelHunter = {
  memberId: string; name: string; login: string | null; sector: string | null; ats: number; advanced: number; share: number | null;
  prospects: boolean; companies: number; prospection: GoalSignal | null;
  touches: number; lateTouches: number; onTime: Rate; lateToday: number; severity: "high" | "medium" | "low" | null;
  replies: number; positive: number;
};
export type ReplyRow = { sent: number; replies: Rate; positive: Rate };
export type ConversionRow = { key: string; label: string; prospects: number; positive: number; ats: number; allAts: number; positiveToAt: Rate; prospectToAt: Rate };
export type HunterWeekRow = { position: number; memberId: string; name: string; M: number; C: number; R: number; A: number; P: number; noShows: number; points: number; f: number; score: number };
export type PanelData = {
  today: string;
  week: { id: string; number: number; startsOn: string; endsOn: string; atTarget: number | null; companyTarget: number | null; cycle: { id: string; code: string; name: string }; partial: boolean } | null;
  pace?: Pace;
  sectors?: { sectorId: string | null; name: string; ats: number }[];
  hunters?: PanelHunter[];
  noHunter?: number;
  hunterOfWeek?: HunterWeekRow | null;
  advanced?: { count: number; of: number };
  resumptions?: { dueThisWeek: number; overdue: number };
  reconciliation?: number;
  rates?: {
    byStep: (ReplyRow & { step: number; label: string })[];
    byChannel: (ReplyRow & { channel: string })[];
    byTemplate: (ReplyRow & { templateId: string; code: string; version: number | null; step: number | null })[];
    unknownOrigin: number;
  };
  conversion?: {
    bySector: ConversionRow[]; byPersona: ConversionRow[]; prospectToAt: Rate; positiveToAt: Rate;
    top: { sector: (ConversionRow & { rate: Rate }) | null; persona: (ConversionRow & { rate: Rate }) | null };
  };
};
/** A week with data: every block present. */
export type FullPanel = Required<PanelData> & { week: NonNullable<PanelData["week"]> };

/** The header's week (app shell), else the current week of its cycle. */
export function usePanel(ids: { weekId?: string; cycleId?: string }) {
  const q = new URLSearchParams({ ...(ids.weekId && { weekId: ids.weekId }), ...(ids.cycleId && { cycleId: ids.cycleId }) });
  return useSWR<PanelData>(`/api/metrics/week?${q}`, fetcher);
}
