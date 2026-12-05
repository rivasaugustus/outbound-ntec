'use client';

import { CalendarDays, History } from "lucide-react";
import type { QueueForecast, QueueHistory } from "../actions/envios";
import { ddmm } from "@/lib/date-only";

import { Button } from "@/components/ui/button";
import { ChannelBadge } from "@/components/app/ui";

/** Another day: a past day's history or a future day's forecast, per step. */
export function DaySummary({ q, onToday }: { q: QueueHistory | QueueForecast; onToday: () => void }) {
  const past = q.mode === "history";
  const text = past
    ? `Histórico de ${ddmm(q.date)}: ${q.sent} ${q.sent === 1 ? "envio feito" : "envios feitos"}${q.late ? `, ${q.late} com atraso` : ""}.`
    : `Previsão para ${ddmm(q.date)}: ${q.total} ${q.total === 1 ? "envio" : "envios"}. Eles entram na fila no dia previsto, e os atrasados de hoje que você não fizer passam para lá.`;
  const Icon = past ? History : CalendarDays;
  return (
    <div className="flex flex-col gap-3">
      <div role="status" className="flex flex-wrap items-center gap-3 rounded-card border border-line bg-raised px-4 py-3 text-[13.5px]">
        <Icon className="size-4 text-muted-foreground" aria-hidden /><span className="grow">{text}</span>
        <Button variant="light" size="sm" onClick={onToday}>Voltar para hoje</Button>
      </div>
      <table className="w-full text-[13.5px]">
        <thead><tr className="text-left text-[12px] text-muted-foreground"><th className="py-2 font-semibold">Passo</th><th className="py-2 text-right font-semibold">{past ? "Enviados" : "Previstos"}</th></tr></thead>
        <tbody>
          {q.byStep.map((s) => {
            const step = q.steps.find((x) => x.step === s.step);
            return (
              <tr key={s.step} className="border-t border-line">
                <td className="py-2">{step ? <ChannelBadge channel={step.channel} label={s.label} /> : s.label}</td>
                <td className="py-2 text-right tabular-nums">{s.count}{s.late ? <span className="ml-1.5 text-danger-text">({s.late} atrasados)</span> : null}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
