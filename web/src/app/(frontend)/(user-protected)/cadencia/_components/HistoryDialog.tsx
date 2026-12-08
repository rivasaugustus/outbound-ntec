'use client';

import { FileText } from "lucide-react";
import { Dialog, LoadingState, Timeline } from "@/components/app/ui";
import { ddmmAt } from "@/lib/date-only";
import { useTemplateHistory, type Combo } from "../actions/cadence";

/** Versions of one combination, newest first, with how many touches used each. */
export function HistoryDialog({ step, combo, onOpenChange }: { step: number | null; combo: Combo; onOpenChange: (o: boolean) => void }) {
  const history = useTemplateHistory(step, combo);
  if (!step) return null;
  return (
    <Dialog open onOpenChange={onOpenChange} title="Histórico de versões">
      {!history.data ? <LoadingState rows={2} /> : (
        <Timeline items={history.data.map((v) => ({
          icon: FileText, tone: v.active ? "ok" : "neutral", title: `v${v.version} · ${v.code}`,
          note: v.active ? "ativa" : `usada em ${v.touches} ${v.touches === 1 ? "toque" : "toques"}`,
          date: ddmmAt(v.createdAt),
        }))} />
      )}
    </Dialog>
  );
}
