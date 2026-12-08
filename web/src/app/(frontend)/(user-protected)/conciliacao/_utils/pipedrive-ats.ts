import type { AtSyncState } from "@/generated/prisma/enums";
import type { BadgeTone } from "@/components/app/ui/badges";

// Labels of the "Pipedrive · ATs" panel (plan 003). Pure, tested in tests/unit/lib/pipedrive-ats-panel.test.ts.

export const PIPEDRIVE_DEAL_URL = "https://polijunior.pipedrive.com/deal/";

export const STATE_LABEL: Record<AtSyncState | "SKIPPED", { label: string; tone: BadgeTone }> = {
  PENDING: { label: "Pendente", tone: "warn" },
  ERROR: { label: "Erro", tone: "danger" },
  REGISTERED: { label: "Registrada", tone: "ok" },
  IGNORED: { label: "Ignorado", tone: "outline" },
  SKIPPED: { label: "Não é AT de outbound", tone: "outline" },
};

/** "agora", "há 5 min", "há 3 h", "ontem 14:05" or "02/12 14:05", in Brasília. */
export function since(iso: string | null, now = new Date()): string {
  if (!iso) return "nunca";
  const t = new Date(iso);
  const min = Math.round((now.getTime() - t.getTime()) / 60_000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  if (min < 12 * 60) return `há ${Math.round(min / 60)} h`;
  const f = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", ...o });
  const day = (d: Date) => f(d, { year: "numeric", month: "2-digit", day: "2-digit" });
  const hm = f(t, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  if (day(t) === day(new Date(now.getTime() - 86_400_000))) return `ontem ${hm}`;
  return `${f(t, { day: "2-digit", month: "2-digit" })} ${hm}`;
}

/** The text of a card's row: the reason, then the warnings. */
export const cardDetail = (c: { reason: string | null; issues: string[] }) => [c.reason, ...c.issues].filter(Boolean).join(" · ") || "—";

/** "Nº do card" typed by the person → id, or null. Accepts the card's Pipedrive link too. */
export function dealIdFrom(input: string): number | null {
  const t = input.trim();
  const m = /(?:\/deal\/)?(\d{1,10})\/?$/.exec(t);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

/** Toast after a reprocess. */
export function reprocessMessage(r: { deal: number; state: AtSyncState | "SKIPPED"; reason?: string | null }): string {
  const s = STATE_LABEL[r.state].label.toLowerCase();
  return `Card ${r.deal}: ${s}${r.reason ? ` (${r.reason})` : ""}.`;
}
