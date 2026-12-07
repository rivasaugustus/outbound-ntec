'use client';

import type { Values } from "@/lib/outbound/message";
import type { Composed } from "../_utils/envios";
import { Field, TextInput, Textarea } from "@/components/app/ui";
import { SegmentsPreview } from "@/components/app/MessagePreview";
import { SuggestFromCalendar } from "./SuggestFromCalendar";

const FIELD: Record<string, { label: string; hint: string; placeholder: string }> = {
  "[RAPPORT]": { label: "Rapport (opcional)", hint: "Vazio: a linha sai da mensagem.", placeholder: "Ex.: Vi a inauguração da nova ala do hospital." },
  "[DIA_SUGERIDO]": { label: "Dia sugerido", hint: "Obrigatório para copiar.", placeholder: "Ex.: terça (16/12) às 10h ou 14h" },
};

/** What the hunter types ([RAPPORT], [DIA_SUGERIDO]) and the final message. */
export function MessageBox({ id, composed, manual, onManual, showPreview }: {
  id: string; composed: NonNullable<Composed>; manual: Values; onManual: (variable: string, value: string) => void; showPreview: boolean;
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
                {v === "[RAPPORT]"
                  ? <Textarea id={fid} rows={2} maxLength={400} value={manual[v] ?? ""} placeholder={f.placeholder} onChange={(e) => onManual(v, e.target.value)} />
                  : (
                    <div className="flex flex-col gap-1">
                      <TextInput id={fid} maxLength={200} value={manual[v] ?? ""} placeholder={f.placeholder} onChange={(e) => onManual(v, e.target.value)} />
                      <SuggestFromCalendar onText={(t) => onManual(v, t)} />
                    </div>
                  )}
              </Field>
            );
          })}
        </div>
      )}
      {showPreview && <SegmentsPreview segments={composed.segments} />}
    </div>
  );
}
