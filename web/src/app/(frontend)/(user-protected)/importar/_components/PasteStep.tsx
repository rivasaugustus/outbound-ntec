'use client';

import { ArrowRight, CircleAlert, ClipboardPaste } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Banner, Field, Panel, Textarea, TextInput } from "@/components/app/ui";
import { SAMPLE } from "../_utils/import";

export function PasteStep({ text, fromDate, nothing, busy, onText, onFromDate, onRead }: {
  text: string; fromDate: string; nothing: boolean; busy: boolean;
  onText: (t: string) => void; onFromDate: (d: string) => void; onRead: () => void;
}) {
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Panel>
        <div className="flex flex-col gap-3.5">
          <Field label="Conteúdo da página de conexões" htmlFor="imp-t" hint="Funciona com o LinkedIn em português ou inglês.">
            <Textarea id="imp-t" rows={14} value={text} onChange={(e) => onText(e.target.value)}
              placeholder="Abra linkedin.com/mynetwork/invite-connect/connections, aperte Ctrl+A, Ctrl+C e cole aqui (Ctrl+V)." />
          </Field>
          {nothing && (
            <Banner tone="danger" icon={<CircleAlert />}>
              <b>Nenhuma conexão reconhecida.</b> O texto colado não tem o formato da página de conexões. Confira se copiou a página certa e se a lista carregou antes do Ctrl+A.
            </Banner>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-[13px]">
              Importar só conexões a partir de
              <TextInput type="date" className="h-[30px] w-[160px]" aria-label="Data mínima de conexão" value={fromDate} onChange={(e) => onFromDate(e.target.value)} />
            </label>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => onText(SAMPLE)}><ClipboardPaste />Colar exemplo</Button>
              <Button disabled={!text.trim() || busy} onClick={onRead}>Ler conexões<ArrowRight /></Button>
            </div>
          </div>
        </div>
      </Panel>
      <Panel title="Como copiar">
        <ol className="flex list-decimal flex-col gap-1.5 pl-[18px] text-[13px] text-muted-foreground">
          <li>No LinkedIn, abra <b className="text-heading">Minha rede › Conexões</b>.</li>
          <li>Role até carregar as conexões que quer importar.</li>
          <li>Aperte <kbd className="rounded bg-chip px-1 font-mono">Ctrl+A</kbd> e depois <kbd className="rounded bg-chip px-1 font-mono">Ctrl+C</kbd>.</li>
          <li>Cole aqui com <kbd className="rounded bg-chip px-1 font-mono">Ctrl+V</kbd>.</li>
        </ol>
        <p className="mt-3 text-xs text-subtle">Cadastre as empresas antes em Empresas: a empresa sugerida só é reconhecida se já for sua.</p>
      </Panel>
    </div>
  );
}
