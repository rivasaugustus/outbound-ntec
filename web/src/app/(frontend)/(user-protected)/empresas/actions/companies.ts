import useSWR from "swr";
import { api, fetcher } from "@/lib/api-client";
import type { GrammaticalGender } from "@/generated/prisma/enums";

export type PreviewStatus = "new" | "similar" | "free" | "mine" | "blocked";
export type PreviewRow = { name: string; nameKey: string; status: PreviewStatus; note: string };
export type Prospection = {
  id: string; weekId: string | null; prospectedOn: string; lastActivityAt: string; contacts: number; week: { number: number } | null;
  company: {
    id: string; name: string; gender: GrammaticalGender; sectorId: string; subsectorId: string | null; sizeId: string | null;
    sector: { name: string }; subsector: { name: string } | null; size: { label: string } | null;
  };
};
export type RegisterResult = { name: string; status: "created" | "prospected" | "skipped"; reason?: string };
export type Batch = { names: string[]; sectorId: string; subsectorId: string | null; sizeId: string | null; gender: GrammaticalGender; weekId: string };
export type WeekOption = { id: string; number: number; startsOn: string; endsOn: string };

export const useProspections = () => useSWR<Prospection[]>("/api/companies", fetcher);
export const useCompanyPreview = (text: string) =>
  useSWR<PreviewRow[]>(text.trim() ? ["company-preview", text] : null, ([, t]: [string, string]) => api.post<PreviewRow[]>("/api/companies/preview", { text: t }));
export const registerCompanies = (b: Batch) => api.post<RegisterResult[]>("/api/companies", b);
export const moveProspections = (ids: string[], weekId: string) => api.patch<{ moved: number }>("/api/companies/prospections", { ids, weekId });
export const updateCompany = (id: string, data: Partial<{ name: string; sectorId: string; subsectorId: string | null; sizeId: string | null; gender: GrammaticalGender }>) =>
  api.patch(`/api/companies/${id}`, data);
