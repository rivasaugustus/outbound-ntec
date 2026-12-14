'use client';

import type { Values } from "@/lib/outbound/message";
import type { Composed } from "../_utils/envios";
import { Field, TextInput } from "@/components/app/ui";
import { SegmentsPreview } from "@/components/app/MessagePreview";
import { SuggestFromCalendar } from "./SuggestFromCalendar";

const FIELD: Record<string, { label: string; hint: string; placeholder: string }> = {
  "[DIA_SUGERIDO]": { label: "Dia sugerido", hint: "Vem da agenda (você + 1 CN livres, à tarde). Obrigatório para copiar.", placeholder: "Ex.: terça (16/12) às 14h ou quarta (17/12) às 15h" },
};

/** [DIA_SUGERIDO] (pre-filled from the calendars, editable) and the final message. */
export function MessageBox({ id, composed, manual, onManual, onSuggest, suggestIssue, showPreview }: {
  id: string; composed: NonNullable<Composed>; manual: Values; onManual: (variable: string, value: string) => void;
  onSuggest: () => string | null; suggestIssue: string | null; showPreview: boolean;
}) {
  return (
    <div className="flex flex-col gap-3">
      {composed.manual.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {composed.manual.map((v) => {
            const f = FIELD[v];
            const fid = `${id}-${v.replace(/\W/g, "")}`;
            return (
              <Field key={v} label={f.label} htmlFor={fid} hint={f.hint}>
                <div className="flex flex-col gap-1">
                  <TextInput id={fid} maxLength={200} value={manual[v] ?? ""} placeholder={f.placeholder} onChange={(e) => onManual(v, e.target.value)} />
                  <SuggestFromCalendar onSuggest={onSuggest} issue={suggestIssue} />
                </div>
              </Field>
            );
          })}
        </div>
      )}
      {showPreview && <SegmentsPreview segments={composed.segments} />}
    </div>
  );
}
