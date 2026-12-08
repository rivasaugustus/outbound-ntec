import { api } from "@/lib/api-client";

export type ImportStatus = "new" | "duplicate" | "filtered" | "noDate" | "blocked";
export type ImportPreviewRow = {
  key: string; name: string; headline: string; connectedAt: string | null; jobTitle: string; status: ImportStatus;
  company: { id: string; name: string } | null; companyGuess: string | null; blockedNote: string | null;
  persona: { id: string; label: string } | null;
  /** lot of the suggested company (week it was prospected); expected = the week before this one */
  lot: { number: number; expected: boolean } | null;
};
export type CommitRow = { name: string; headline: string; jobTitle: string; connectedAt: string | null; companyId: string | null; personaId: string | null };
export type ImportResult = { imported: number; inCadence: number; withoutCompany: number; skipped: { name: string; reason: string }[] };

export const previewImport = (text: string, fromDate: string | null) => api.post<ImportPreviewRow[]>("/api/imports/preview", { text, fromDate });
export const commitImport = (rows: CommitRow[]) => api.post<ImportResult>("/api/imports", { rows });
