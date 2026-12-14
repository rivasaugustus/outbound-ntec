'use client';

import { useState } from "react";
import { ChevronDown, CircleCheck, Info, MessagesSquare } from "lucide-react";
import Link from "next/link";
import type { QueueItem, QueueToday } from "../actions/envios";
import type { ManualFields } from "../actions/useManualFields";
import { compose, defaultTab, manualKey, stepTabs } from "../_utils/envios";
import { whatsappLink } from "@/lib/outbound/message";

import { Button } from "@/components/ui/button";
import { EmptyState, PillTabs } from "@/components/app/ui";
import { ErrorBoundary } from "@/components/app/ErrorBoundary";
import { BrokenCard } from "./BrokenCard";
import { QueueCard } from "./QueueCard";

const PAGE = 50;
/** LinkedIn 1 batches this big go through Contatos › bulk mark. */
const BIG_BATCH = 50;

export type CardHandlers = {
  onCopy: (i: QueueItem, text: string) => void; onSent: (i: QueueItem) => void;
  onReplied: (i: QueueItem) => void; onMore: (i: QueueItem) => void; onFix: (i: QueueItem) => void;
};

/** Today: one tab per step (late ones open first), progress, the cards; 50 per tab with "Mostrar mais". */
export function TodayQueue({ q, busy, sent, handlers, fields }: { q: QueueToday; busy: Set<string>; sent: Set<string>; handlers: CardHandlers; fields: ManualFields }) {
  const tabs = stepTabs(q.steps, q.items);
  // the opening tab is fixed on mount: finishing a tab's late ones doesn't jump to another tab
  const [tab, setTab] = useState<number | null>(() => defaultTab(tabs));
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const current = tab;
  const list = q.items.filter((i) => i.step === current);
  const first = q.steps[0]?.step;
  const pct = q.progress.total ? Math.round((q.progress.done / q.progress.total) * 100) : 0;

  if (!q.items.length) {
    return (
      <EmptyState icon={CircleCheck} celebrate title="Fila em dia"
        text={q.progress.done ? `Você fez todos os ${q.progress.done} envios previstos para hoje.` : "Nenhum envio previsto para hoje."}
        action={<Button variant="light" asChild><Link href="/conversas"><MessagesSquare />Ver conversas</Link></Button>} />
    );
  }
  const toggle = (id: string) => setOpen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  return (
    <section className="panel flex flex-col gap-3.5">
      <PillTabs label="Passos da cadência" value={String(current)} onChange={(v) => { setTab(Number(v)); setShown(PAGE); }}
        options={tabs.map((t) => ({ value: String(t.step), label: t.label, count: t.count, late: t.late > 0 }))} />
      <div className="flex items-center gap-3">
        <div role="progressbar" aria-label="Envios feitos" aria-valuenow={q.progress.done} aria-valuemax={q.progress.total} className="h-2 grow overflow-hidden rounded-full bg-white/[.08]">
          <i className="block h-full rounded-full bg-ntec-text" style={{ width: `${pct}%` }} />
        </div>
        <span className="whitespace-nowrap text-[13px] text-muted-foreground">{q.progress.done} de {q.progress.total} feitos · atrasados primeiro, depois pela data prevista</span>
      </div>
      {current === first && list.length > BIG_BATCH && (
        <div role="note" className="flex flex-wrap items-center gap-3 rounded-card bg-ntec-soft px-4 py-3 text-[13.5px]">
          <Info className="size-4" aria-hidden />
          <span className="grow">{tabs.find((t) => t.step === first)?.label} tem {list.length} contatos esperando o primeiro toque. Para registrar em lote, use <b>Contatos › Marcar {tabs.find((t) => t.step === first)?.label} como enviado hoje</b>.</span>
          <Button variant="light" size="sm" asChild><Link href="/contatos">Abrir Contatos</Link></Button>
        </div>
      )}
      {list.length === 0
        ? <EmptyState icon={CircleCheck} title={`Nada em ${tabs.find((t) => t.step === current)?.label ?? "este passo"} para hoje`} text="Os próximos toques deste passo aparecem aqui no dia previsto." />
        : list.slice(0, shown).map((i) => (
          <ErrorBoundary key={manualKey(i)} where="envios:card" resetKey={i} fallback={(e) => <BrokenCard item={i} error={e} onFix={() => handlers.onFix(i)} />}>
            <QueueEntry item={i} busy={busy} sent={sent} handlers={handlers} fields={fields} open={open.has(manualKey(i))} onToggle={() => toggle(manualKey(i))} />
          </ErrorBoundary>
        ))}
      {list.length > 0 && (
        <div className="flex items-center justify-between text-[13px] text-muted-foreground">
          <span>Mostrando {Math.min(shown, list.length)} de {list.length}</span>
          {list.length > shown && <Button variant="secondary" size="sm" onClick={() => setShown((s) => s + PAGE)}><ChevronDown />Mostrar mais {Math.min(PAGE, list.length - shown)}</Button>}
        </div>
      )}
    </section>
  );
}

/** One card; the message is composed here so a failure stays inside the card's boundary. */
function QueueEntry({ item: i, busy, sent, handlers, fields, open, onToggle }: {
  item: QueueItem; busy: Set<string>; sent: Set<string>; handlers: CardHandlers; fields: ManualFields; open: boolean; onToggle: () => void;
}) {
  const key = manualKey(i);
  const composed = compose(i, fields.manual[i.approachId]);
  return (
    <QueueCard item={i} composed={composed} manual={fields.manual[i.approachId] ?? {}} open={open} busy={busy.has(i.approachId)} sent={sent.has(key)}
      whatsapp={i.channel === "WHATSAPP" ? whatsappLink(i.contact.phone, composed?.text ?? "") : null}
      onManual={(v, value) => fields.onManual(i.approachId, v, value)} onSuggest={() => fields.suggestAgain(i.approachId)} suggestIssue={fields.issue}
      onToggle={onToggle} onCopy={() => composed && handlers.onCopy(i, composed.text)}
      onSent={() => handlers.onSent(i)} onReplied={() => handlers.onReplied(i)} onMore={() => handlers.onMore(i)} onFix={() => handlers.onFix(i)} />
  );
}
