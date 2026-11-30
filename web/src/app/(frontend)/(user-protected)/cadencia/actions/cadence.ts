import useSWR from "swr";
import { api, fetcher } from "@/lib/api-client";
import type { Channel } from "@/generated/prisma/enums";

export type Step = { step: number; label: string; channel: Channel; offsetBusinessDays: number; active: boolean };
export type Template = {
  id: string; code: string; version: number; step: number; body: string; active: boolean; createdAt: string;
  sectorId: string | null; personaId: string | null; experimentVariantId: string | null;
  sector: { id: string; name: string; parentId: string | null } | null; persona: { id: string; label: string } | null;
};
export type TemplateVersion = Template & { touches: number };
export type Combo = { sectorId: string | null; personaId: string | null };

export const useCadence = () => useSWR<{ steps: Step[]; inProgress: number }>("/api/cadence-steps", fetcher);
export const saveCadence = (steps: Step[]) => api.put<{ steps: Step[]; inProgress: number }>("/api/cadence-steps", { steps });

export const useActiveTemplates = () => useSWR<Template[]>("/api/message-templates", fetcher);
export const saveTemplate = (step: number, combo: Combo, body: string) => api.post<Template>("/api/message-templates", { step, ...combo, body });
export const deactivateTemplate = (id: string) => api.delete(`/api/message-templates/${id}`);

const q = (step: number, c: Combo) =>
  `step=${step}${c.sectorId ? `&sectorId=${c.sectorId}` : ""}${c.personaId ? `&personaId=${c.personaId}` : ""}`;
export const useTemplateHistory = (step: number | null, c: Combo) =>
  useSWR<TemplateVersion[]>(step ? `/api/message-templates/history?${q(step, c)}` : null, fetcher);
