import useSWR from "swr";
import { api, fetcher } from "@/lib/api-client";

export type Subsector = { id: string; name: string; sort: number; active: boolean; companies: number; pain: string | null };
export type Sector = Subsector & { subsectors: Subsector[] };
export type CompanySize = { id: string; code: string; label: string; sort: number; active: boolean; companies: number };

export const useSectorTree = () => useSWR<Sector[]>("/api/sectors", fetcher);
export const useCompanySizes = () => useSWR<CompanySize[]>("/api/company-sizes", fetcher);

export const createSector = (name: string, parentId: string | null, sort: number) => api.post("/api/sectors", { name, parentId, sort });
export const updateSector = (id: string, data: Partial<{ name: string; sort: number; active: boolean; pain: string | null }>) => api.patch(`/api/sectors/${id}`, data);
export const deleteSector = (id: string) => api.delete(`/api/sectors/${id}`);

export const createSize = (code: string, label: string, sort: number) => api.post("/api/company-sizes", { code, label, sort });
export const updateSize = (id: string, data: Partial<{ label: string; sort: number; active: boolean }>) => api.patch(`/api/company-sizes/${id}`, data);
export const deleteSize = (id: string) => api.delete(`/api/company-sizes/${id}`);

/** Size code from its label: "Médio (50–249)" → "medio-50-249". */
export const sizeCode = (label: string) =>
  label.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
