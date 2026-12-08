'use client';

import { useRef, useState } from "react";
import { History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ChannelBadge, Panel, Textarea } from "@/components/app/ui";
import { MessagePreview } from "@/components/app/MessagePreview";
import { VARIABLES } from "@/lib/outbound/render-template";
import { ddmmAt } from "@/lib/date-only";
import type { Step, Template } from "../actions/cadence";

type Props = {
  step: Step; columnLabel: string; own: Template | undefined; inherited: Template | null; isDefault: boolean;
  sample: Record<string, string>; onSave: (body: string) => Promise<void>; onRemoveOwn: () => void; onHistory: () => void;
};

/** Edit one combination's text. Saving creates the next version; touches keep the exact one they sent. Render with a `key`. */
export function TemplateEditor({ step, columnLabel, own, inherited, isDefault, sample, onSave, onRemoveOwn, onHistory }: Props) {
  const start = own?.body ?? inherited?.body ?? "";
  const [text, setText] = useState(start);
  const [busy, setBusy] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const next = (own?.version ?? 0) + 1;
  const dirty = text.trim() !== (own?.body ?? "").trim() && text.trim() !== "";

  const insert = (v: string) => {
    const el = area.current; const at = el?.selectionStart ?? text.length;
    setText(text.slice(0, at) + v + text.slice(at));
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(at + v.length, at + v.length); });
  };
  const save = async () => { setBusy(true); try { await onSave(text.trim()); } catch { /* toast */ } finally { setBusy(false); } };

  const status = own
    ? `v${own.version} · ${own.code} · salva em ${ddmmAt(own.createdAt)} · só uma versão fica ativa por combinação.`
    : inherited ? `Sem texto próprio: herda ${inherited.code} v${inherited.version}. Salvar cria um texto só para esta combinação.`
    : "Sem texto. Salvar cria o primeiro.";

  return (
    <Panel
      title={<span className="flex flex-wrap items-center gap-2"><ChannelBadge channel={step.channel} label={step.label} />{columnLabel}</span>}
      description={status}
      actions={own && <Button variant="ghost" size="sm" onClick={onHistory}><History />Histórico de versões</Button>}
    >
      <div className="grid items-start gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-2">
          <span className="text-[12.5px] font-semibold text-fg">Texto</span>
          <div className="flex flex-wrap gap-1">
            {VARIABLES.map((v) => (
              <button key={v} type="button" onClick={() => insert(v)} className="cursor-pointer rounded-full bg-chip px-2 py-0.5 font-mono text-[11.5px] text-ntec-text hover:bg-chip-strong">{v}</button>
            ))}
          </div>
          <Textarea ref={area} rows={10} aria-label="Texto da mensagem" value={text} onChange={(e) => setText(e.target.value)} />
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-[12.5px] font-semibold text-fg">Prévia com Marina Coelho · Hospital Santa Aurora</span>
          <MessagePreview body={text} values={sample} />
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <span className="text-[13px] text-muted-foreground">Salvar cria a v{next}{own ? `. A v${own.version} fica no histórico` : ""}: cada toque guarda a versão exata que foi enviada.</span>
        <div className="flex gap-2">
          {own && !isDefault && <Button variant="danger-ghost" disabled={busy} onClick={onRemoveOwn}>Remover texto próprio</Button>}
          {dirty && <Button variant="secondary" disabled={busy} onClick={() => setText(start)}>Descartar mudanças</Button>}
          <Button disabled={!dirty || busy} onClick={save}>Salvar como v{next}</Button>
        </div>
      </div>
    </Panel>
  );
}
