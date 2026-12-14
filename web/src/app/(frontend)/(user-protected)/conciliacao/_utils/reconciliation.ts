import type { BadgeTone } from "@/components/app/ui";
import type { Candidate, QueueItem } from "../actions/reconciliation";

// Pure helpers of the Conciliação screen (B5b).

/** Similarity level → badge tone (the score isn't a percentage, so only the level is shown). */
export const levelTone = (level: "alta" | "média" | "baixa"): BadgeTone => (level === "alta" ? "ok" : level === "média" ? "warn" : "neutral");

/** "Pedro Antunes · Mercado Central" as the card title has it. */
export const sentAs = (a: Pick<QueueItem, "prospectNameRaw" | "companyNameRaw">) => [a.prospectNameRaw, a.companyNameRaw].filter(Boolean).join(" · ");

/** Text of the confirm dialog: linking can't be undone here yet. */
export function confirmText(at: Pick<QueueItem, "prospectNameRaw" | "companyNameRaw">, c: Pick<Candidate, "contactName" | "companyName" | "hunter">) {
  return `A AT de ${sentAs(at)} passa a ser da abordagem de ${c.contactName}${c.companyName ? ` (${c.companyName})` : ""}, do hunter ${c.hunter}. A abordagem vai para "AT marcada" e, se a rodada não tinha resposta, ganha uma resposta positiva. Não dá para desfazer pela plataforma.`;
}

/** Hunters to choose for "Definir hunter": active people with a prospecting role, by name. */
export function hunterOptions(people: { id: string; displayName: string; active: boolean; roles: string[] }[]) {
  return people.filter((p) => p.active && p.roles.some((r) => r === "HUNTER" || r === "INGRESSANTE"))
    .map((p) => ({ id: p.id, name: p.displayName })).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}
