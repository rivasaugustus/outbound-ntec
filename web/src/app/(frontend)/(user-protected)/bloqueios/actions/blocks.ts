import useSWR from "swr";
import { api, fetcher } from "@/lib/api-client";

export type ManualBlock = { id: string; reason: string; until: string | null; createdAt: string; company: { id: string; name: string }; createdBy: { id: string; displayName: string } };
export type AutoBlock = { lastActivityAt: string; freesAt: string; company: { id: string; name: string }; member: { id: string; displayName: string } };
export type BlocksResponse = { blockDays: number; manual: ManualBlock[]; automatic: AutoBlock[] };

export const useBlocks = () => useSWR<BlocksResponse>("/api/company-blocks", fetcher);
export type NewBlock = { companyName: string; reason: string; until: string | null; sectorId?: string };
export const createBlock = (b: NewBlock) => api.post("/api/company-blocks", b);
export const removeBlock = (id: string) => api.delete(`/api/company-blocks/${id}`);

export const REASONS = ["Já é cliente", "Card aberto no Pipedrive", "Pediu para não ser contatado", "Outro"] as const;
