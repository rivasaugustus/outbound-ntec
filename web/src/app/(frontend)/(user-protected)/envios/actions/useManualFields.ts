import { useEffect, useMemo, useRef, useState } from "react";
import { useAvailability } from "../../calendario/actions/calendario";
import { calendarIssue } from "../../calendario/_utils/calendario";
import { assignSuggestions, suggestionPairs, suggestionPool, suggestionText, type PoolSlot } from "@/lib/outbound/suggested-day";
import { reportClientError } from "@/lib/report-client-error";
import type { Values } from "@/lib/outbound/message";
import type { QueueToday } from "./envios";

const DIA = "[DIA_SUGERIDO]";

/** What the queue's cards need from the manual fields (per contact). */
export type ManualFields = {
  manual: Record<string, Values>;
  onManual: (approachId: string, variable: string, value: string) => void;
  suggestAgain: (approachId: string) => string | null;
  issue: string | null;
};

/**
 * What goes into the manual variables, per contact (approachId): [DIA_SUGERIDO] comes pre-filled from
 * the calendars (2 afternoon options, spread over the contacts) and stays editable. The rotation
 * starts after the contacts already done today, so a reload doesn't hand their times to the next ones.
 */
export function useManualFields(q: QueueToday | null) {
  const availability = useAvailability(q ? undefined : null);
  const a = availability.data;
  const [manual, setManual] = useState<Record<string, Values>>({});
  const cursor = useRef<number | null>(null);
  // calendar data comes from Google: a surprise in it must cost the suggestion, never the page (plan 003).
  // Every pair's text is built once here, so the effect and "Sugerir da agenda" below can't throw.
  const { pool, broken } = useMemo(() => {
    try {
      const p = a && !calendarIssue(a, true) ? suggestionPool(a.days, a.today) : [];
      suggestionPairs(p).forEach(suggestionText);
      return { pool: p, broken: false };
    } catch (e) {
      reportClientError(e, "boundary", { where: "envios:suggestion-pool" });
      return { pool: [] as PoolSlot[], broken: true };
    }
  }, [a]);

  useEffect(() => {
    if (!q || !pool.length) return;
    const empty = [...new Set(q.items.filter((i) => i.message?.manual.includes(DIA)).map((i) => i.approachId))]
      .filter((id) => manual[id]?.[DIA] === undefined);
    if (!empty.length) return;
    cursor.current ??= new Set(q.doneToday.map((d) => d.approachId)).size;
    const { byKey, next } = assignSuggestions(empty, pool, cursor.current);
    cursor.current = next;
    setManual((m) => {
      const out = { ...m };
      for (const id of empty) if (out[id]?.[DIA] === undefined) out[id] = { ...out[id], [DIA]: byKey[id] };
      return out;
    });
  }, [q, pool, manual]);

  const onManual = (approachId: string, variable: string, value: string) => setManual((m) => ({ ...m, [approachId]: { ...m[approachId], [variable]: value } }));
  /** A fresh suggestion for one contact (the "Sugerir da agenda" link), continuing the rotation. */
  const suggestAgain = (approachId: string): string | null => {
    if (!pool.length) return null;
    const { byKey, next } = assignSuggestions([approachId], pool, cursor.current ?? 0);
    cursor.current = next;
    onManual(approachId, DIA, byKey[approachId]);
    return byKey[approachId];
  };

  return {
    manual, onManual, suggestAgain,
    /** Still reading the calendars (export waits for it). */
    loading: !!q && !a && !availability.error,
    /** Why there is no suggestion (calendar not authorized, no CN…), shown as a notice. */
    issue: broken ? "Não deu para montar a sugestão da agenda: preencha o dia sugerido à mão." : availability.error ? "Não deu para ler as agendas: preencha o dia sugerido à mão." : a ? calendarIssue(a, true) ?? (pool.length ? null : "Nenhum horário livre com CN nos próximos 10 dias úteis.") : null,
  };
}
