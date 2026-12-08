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
  memberId: string; name: string; login: string | null; ats: number; advanced: number; share: number | null;
  /** sector = allocation this week (what they prospect); cadenceSector = the lot of the contacts they work now */
  sector: string | null; cadenceSector: string | null; imported: number;
  prospects: boolean; companies: number; prospection: GoalSignal | null;
  touches: number; lateTouches: number; onTime: Rate; lateToday: number; severity: "high" | "medium" | "low" | null;
  replies: number; positive: number;
};
/** Lote (user decision 2026-12-08): the companies of week n-1, whose contacts this week imports as a rule. */
export type PanelLot = {
  weekId: string; number: number; companies: number; contacts: number; sent: number; replies: number; positive: number; ats: number; discarded: number;
  contactsPerCompany: number | null; replyRate: Rate; positiveRate: Rate; contactToAt: Rate;
};
export type PanelImports = { total: number; fromPreviousLot: number; fromThisWeek: number; older: number; noLot: number };
export type ReplyRow = { sent: number; replies: Rate; positive: Rate };
export type ConversionRow = { key: string; label: string; prospects: number; positive: number; ats: number; allAts: number; positiveToAt: Rate; prospectToAt: Rate };
export type HunterWeekRow = { position: number; memberId: string; name: string; M: number; C: number; R: number; A: number; P: number; noShows: number; points: number; f: number; score: number };
export type PanelWeek = { id: string; number: number; startsOn: string; endsOn: string };
export type PanelData = {
  today: string;
  /** the week shown contains today: "late today", resumptions and the queue are numbers of now */
  current?: boolean;
  /** the cycle's weeks that have started (the week picker) */
  weeks?: PanelWeek[];
  week: { id: string; number: number; startsOn: string; endsOn: string; atTarget: number | null; companyTarget: number | null; cycle: { id: string; code: string; name: string }; partial: boolean } | null;
  pace?: Pace;
  sectors?: { sectorId: string | null; name: string; ats: number }[];
  hunters?: PanelHunter[];
  noHunter?: number;
  hunterOfWeek?: HunterWeekRow | null;
  advanced?: { count: number; of: number };
  imports?: PanelImports;
  lot?: PanelLot | null;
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
export function usePanel(ids: { weekId?: string; cycleId?: string; week?: number | null }) {
  const q = new URLSearchParams({ ...(ids.weekId && { weekId: ids.weekId }), ...(ids.cycleId && { cycleId: ids.cycleId }), ...(ids.week && { week: String(ids.week) }) });
  return useSWR<PanelData>(`/api/metrics/week?${q}`, fetcher, { keepPreviousData: true }); // switching weeks doesn't blank the page
}
