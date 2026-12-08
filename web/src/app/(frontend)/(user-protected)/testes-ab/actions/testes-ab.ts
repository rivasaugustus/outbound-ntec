import useSWR from "swr";
import { api, fetcher } from "@/lib/api-client";

// Shape of /api/experiments (services/experiments, A5d + A5e). Dates are date-only strings.

export type Rate = { n: number; d: number; pct: number | null };
export type ExperimentStatus = "PLANNED" | "RUNNING" | "FINISHED";
export type Variant = {
  id: string; label: "A" | "B"; templates: number; hunters: { memberId: string; name: string }[]; weeksAllocated: number;
  sent: number; replies: number; positive: number; ats: number; replyRate: Rate; positiveRate: Rate; atRate: Rate;
};
export type Experiment = {
  id: string; name: string; description: string | null; status: ExperimentStatus; conclusion: string | null; createdAt: string;
  cycle: { id: string; code: string };
  startWeek: { id: string; number: number; startsOn: string }; endWeek: { id: string; number: number; endsOn: string };
  phase: "before" | "during" | "after";
  weeks: { id: string; number: number; startsOn: string; endsOn: string }[];
  variants: Variant[]; smallSample: boolean;
};
export type ExperimentInput = { name: string; description: string | null; startWeekId: string; endWeekId: string; variants: { A: string[]; B: string[] } };
export type Missing = { weekNumber: number; memberId: string }[];

export const useExperiments = (cycleId?: string) => useSWR<{ today: string; items: Experiment[] }>(`/api/experiments${cycleId ? `?cycleId=${cycleId}` : ""}`, fetcher);

export const createExperiment = (b: ExperimentInput) => api.post<Experiment & { missing: Missing }>("/api/experiments", b);
export const updateExperiment = (id: string, b: Partial<ExperimentInput> & { status?: ExperimentStatus; conclusion?: string | null }) =>
  api.patch<Experiment & { missing: Missing }>(`/api/experiments/${id}`, b);
export const deleteExperiment = (id: string) => api.delete(`/api/experiments/${id}`);

// The form's weeks and hunters (Ciclos e semanas, leadership).
export { useCycle, useCyclePeople } from "../../ciclos/actions/cycles";
