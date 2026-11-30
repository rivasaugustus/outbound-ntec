import useSWR from "swr";
import { api, fetcher } from "@/lib/api-client";

export type PersonaRule = { id: string; pattern: string; priority: number };
export type Persona = { id: string; code: string; label: string; sort: number; isDefault: boolean; active: boolean; rules: PersonaRule[] };

export const usePersonas = () => useSWR<Persona[]>("/api/personas", fetcher);
export const updatePersona = (id: string, data: Partial<{ label: string; active: boolean; isDefault: true }>) => api.patch(`/api/personas/${id}`, data);
export const saveRules = (rules: { personaId: string; pattern: string; priority: number }[]) => api.put<Persona[]>("/api/personas/rules", { rules });
