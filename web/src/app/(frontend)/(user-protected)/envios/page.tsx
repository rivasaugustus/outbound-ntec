'use client';

import { useState } from "react";
import toast from "react-hot-toast";

import { createResponse, createResumption, markSent, undoResponse, undoTouch, useQueue, type QueueItem } from "./actions/envios";
import { discardContacts, restoreContacts, updateContact } from "@/frontend/(user-protected)/contatos/actions/contacts";
import { useManualFields } from "./actions/useManualFields";
import { longDay, manualKey, sentMessage } from "./_utils/envios";
import { exportFilename, queueMarkdown } from "./_utils/export-md";
import { downloadText } from "@/lib/download";
import { ddmm } from "@/lib/date-only";
import { errorText } from "@/lib/report-client-error";

import { Download, Info } from "lucide-react";
import { Button } from "@/components/ui/button";

import { ErrorState, LoadingState, Segmented, Stat, toastUndo } from "@/components/app/ui";
import { ErrorBoundary } from "@/components/app/ErrorBoundary";
import { PageHeader } from "@/components/app/shell/PageHeader";
import { useApp } from "@/components/app/shell/AppContext";
import { ContactDrawer } from "@/frontend/(user-protected)/contatos/_components";
import { DayNav, DaySummary, DoneToday, MoreDialog, QueueBoard, ResponseDialog, ResumeDialog, TodayQueue, type ReplyTarget } from "./_components";

const LEAVE_MS = 450;
const report = (e: unknown) => toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
const firstName = (i: QueueItem) => i.contact.name.trim().split(/\s+/)[0];
const small = (n: number) => <small className="text-[15px] font-semibold text-muted-foreground"> de {n}</small>;

// Envios de hoje (B4a): the hunter's queue of the day, a past day's history or a future day's forecast.
export default function EnviosPage() {
  const { period, me } = useApp();
  const [date, setDate] = useState<string | null>(null);
  const queue = useQueue(date);
  const q = queue.data;
  const fields = useManualFields(q?.mode === "today" ? q : null);
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [sent, setSent] = useState<Set<string>>(new Set());
  const [reply, setReply] = useState<ReplyTarget | null>(null);
  const [resume, setResume] = useState<QueueItem | null>(null);
  const [more, setMore] = useState<QueueItem | null>(null);
  const [drawer, setDrawer] = useState<string | null>(null);
  const [view, setView] = useState<"fila" | "quadro">("fila");
  const refresh = () => queue.mutate();
  const withBusy = async (id: string, fn: () => Promise<void>) => {
    setBusy((s) => new Set(s).add(id));
    try { await fn(); } catch (e) { report(e); } finally { setBusy((s) => { const n = new Set(s); n.delete(id); return n; }); }
  };
  const undoing = (fn: () => Promise<unknown>, ok: string) => async () => { try { await fn(); await refresh(); toast.success(ok); } catch (e) { report(e); } };

  const handlers = {
    onCopy: async (i: QueueItem, text: string) => {
      try { await navigator.clipboard.writeText(text); toast.success(`Mensagem de ${i.label} copiada.`); }
      catch { toast.error("Não deu para copiar aqui. Use “Ver mensagem” e copie o texto."); }
    },
    onSent: (i: QueueItem) => withBusy(i.approachId, async () => {
      const r = await markSent(i.approachId, i.step);
      // "Enviado" stays on the card for a moment before it leaves (old app / prototype)
      setSent((s) => new Set(s).add(manualKey(i)));
      await new Promise((ok) => setTimeout(ok, LEAVE_MS));
      await refresh();
      setSent((s) => { const n = new Set(s); n.delete(manualKey(i)); return n; });
      toastUndo(sentMessage(i, r.finished), undoing(() => undoTouch(r.touch.id), "Envio desfeito."));
    }),
    onReplied: (i: QueueItem) => setReply({ approachId: i.approachId, name: i.contact.name, role: i.contact.jobTitle || i.contact.headline, track: i.track }),
    onMore: (i: QueueItem) => setMore(i),
    onFix: (i: QueueItem) => setDrawer(i.approachId),
  };

  const onReply = async (kind: "POSITIVE" | "NEGATIVE", respondedOn: string, originStep: number) => {
    const target = reply!;
    try {
      const r = await createResponse({ approachId: target.approachId, kind, respondedOn, originStep });
      await refresh();
      const first = target.name.trim().split(/\s+/)[0];
      toastUndo(kind === "POSITIVE" ? `Resposta positiva registrada. ${first} foi para Conversas.` : `Resposta negativa registrada. Abordagem de ${first} encerrada.`,
        undoing(() => undoResponse(r.response.id), "Resposta desfeita."));
    } catch (e) { report(e); throw e; }
  };
  const onResume = async (resumeOn: string, reason: string) => {
    const i = resume!;
    try { await createResumption(i.approachId, resumeOn, reason || null); await refresh(); toast.success(`Retomada de ${firstName(i)} agendada para ${ddmm(resumeOn)}.`); }
    catch (e) { report(e); throw e; }
  };
  const onNoWhatsapp = (i: QueueItem) => withBusy(i.approachId, async () => {
    await updateContact(i.approachId, { noWhatsapp: true });
    await refresh();
    toastUndo(`WhatsApp e ligação de ${firstName(i)} pulados. Não contam como pendentes.`, undoing(() => updateContact(i.approachId, { noWhatsapp: false }), "Desfeito."));
  });
  const onDiscard = (i: QueueItem) => withBusy(i.approachId, async () => {
    const { discarded } = await discardContacts([i.approachId]);
    await refresh();
    if (!discarded.length) { toast.error("Este contato não pode ser descartado."); return; }
    toastUndo(`${firstName(i)} descartado. Saiu da fila.`, undoing(() => restoreContacts(discarded), "Descarte desfeito."));
  });

  const today = q?.mode === "today" ? q : null;
  const onExport = () => today && downloadText(exportFilename(today.date), queueMarkdown({ date: today.date, hunter: me.name, items: today.items, manual: fields.manual }), "text/markdown");
  const exportButton = today && today.items.length > 0 && (
    <Button variant="outline" size="sm" onClick={onExport} disabled={fields.loading} title={fields.loading ? "Lendo as agendas para o dia sugerido…" : undefined}>
      <Download />{fields.loading ? "Lendo agendas…" : "Exportar .md"}
    </Button>
  );
  const stats = today ? <>
    <Stat emphasis="lead" value={<>{today.progress.done}{small(today.progress.total)}</>} label="envios feitos" />
    <Stat emphasis="alert" value={today.progress.late} label="atrasados" />
    <Stat value={today.withMissingData} label="com dados faltando" />
  </> : undefined;

  return (
    <>
      <PageHeader sub={`NTec · ${q ? longDay(q.date) : ""}${period.week ? ` · S${String(period.week.number).padStart(2, "0")}` : ""}`} stats={stats}
        actions={q && <div className="flex flex-wrap items-center gap-2">{exportButton}<DayNav today={q.today} date={q.date} onChange={setDate} /></div>} />
      <ErrorBoundary where="envios:page" resetKey={q} fallback={(e, reset) => (
        <ErrorState title="A fila de hoje quebrou ao montar." text={`${errorText(e)}. O erro foi registrado; nada foi marcado.`} onRetry={() => { reset(); void refresh(); }} />
      )}>
        {queue.error ? <ErrorState onRetry={refresh} />
          : !q ? <LoadingState rows={4} />
          : q.mode !== "today" ? <DaySummary q={q} onToday={() => setDate(null)} />
          : <>
            {q.items.length > 0 && fields.issue && (
              <p role="note" className="flex items-center gap-2 text-[13px] text-muted-foreground"><Info className="size-4" aria-hidden />Dia sugerido: {fields.issue}</p>
            )}
            {q.items.length > 0 && <Segmented label="Visualização" value={view} onChange={setView} options={[{ value: "fila", label: "Fila" }, { value: "quadro", label: "Quadro" }]} />}
            {view === "quadro" && q.items.length > 0
              ? <QueueBoard q={q} busy={busy} sent={sent} handlers={handlers} manual={fields.manual} />
              : <TodayQueue key={q.date} q={q} busy={busy} sent={sent} handlers={handlers} fields={fields} />}
            <DoneToday done={q.doneToday} steps={q.steps} onUndo={(t) => undoing(() => undoTouch(t.touchId), `Envio de ${t.name} desfeito.`)()} />
          </>}
      </ErrorBoundary>

      <ResponseDialog key={reply?.approachId ?? "none"} target={reply} today={q?.today ?? ""} onOpenChange={(o) => !o && setReply(null)} onSave={onReply} />
      <ResumeDialog key={resume?.approachId ?? "none-r"} target={resume && { name: resume.contact.name }} today={q?.today ?? ""} onOpenChange={(o) => !o && setResume(null)} onSave={onResume} />
      <MoreDialog target={more && { name: more.contact.name, noWhatsapp: more.contact.noWhatsapp }} hasWhatsappSteps={!!q?.steps.some((s) => s.channel === "WHATSAPP")}
        onOpenChange={(o) => !o && setMore(null)} onEdit={() => setDrawer(more!.approachId)} onResume={() => setResume(more)}
        onNoWhatsapp={() => onNoWhatsapp(more!)} onDiscard={() => onDiscard(more!)} />
      <ContactDrawer approachId={drawer} onClose={() => setDrawer(null)} onSaved={refresh} />
    </>
  );
}
