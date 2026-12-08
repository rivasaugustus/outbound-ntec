'use client';

import { useState } from "react";
import { Plus } from "lucide-react";
import type { GrammaticalGender } from "@/generated/prisma/enums";
import { Button } from "@/components/ui/button";
import { Field, Panel, Segmented, Select, Textarea } from "@/components/app/ui";
import { SectorFields, type SectorTree } from "@/components/app/SectorFields";
import { weekCode } from "@/lib/period-label";
import { ddmm } from "@/lib/date-only";
import { registerable } from "../_utils/companies";
import type { Batch, PreviewRow, WeekOption } from "../actions/companies";
import { PreviewList } from "./PreviewList";

/**
 * "Cadastrar em lote": one per line; one sector/size/article/week for the whole batch. The week starts
 * empty: the hunter says which week they prospected them (often last week's work registered on Monday).
 * `weeks` = the weeks already started, newest first.
 */
export function BatchRegister({ text, onText, preview, loading, tree, sizes, weeks, onRegister }: {
  text: string; onText: (t: string) => void; preview: PreviewRow[] | undefined; loading: boolean;
  tree: SectorTree; sizes: { id: string; label: string; active: boolean }[]; weeks: WeekOption[];
  onRegister: (b: Batch) => Promise<void>;
}) {
  const [sector, setSector] = useState({ sectorId: "", subsectorId: "" });
  const [sizeId, setSizeId] = useState("");
  const [gender, setGender] = useState<GrammaticalGender>("FEMININO");
  const [weekId, setWeekId] = useState("");
  const [busy, setBusy] = useState(false);
  const names = registerable(preview ?? []).map((r) => r.name);
  const ready = names.length > 0 && !!sector.sectorId && !!weekId && !loading;

  const submit = async () => {
    setBusy(true);
    try {
      await onRegister({ names, sectorId: sector.sectorId, subsectorId: sector.subsectorId || null, sizeId: sizeId || null, gender, weekId });
    } catch { /* page shows the error */ } finally { setBusy(false); }
  };

  return (
    <Panel title="Cadastrar em lote" description="Uma empresa por linha. O reconhecimento ignora acento, maiúscula e sufixos como Ltda ou S.A.">
      <div className="grid items-start gap-4 md:grid-cols-2">
        <Field label="Empresas" htmlFor="emp-text"><Textarea id="emp-text" rows={10} className="font-mono text-[13px]" value={text} onChange={(e) => onText(e.target.value)} /></Field>
        <div className="flex flex-col gap-1.5"><span className="text-[12.5px] font-semibold text-fg">Prévia</span><PreviewList rows={preview} loading={loading} /></div>
      </div>
      <div className="my-4 h-px bg-line" />
      <div className="grid items-end gap-3 md:grid-cols-5">
        <SectorFields tree={tree} idPrefix="emp" {...sector} onChange={setSector} />
        <Field label="Porte" htmlFor="emp-p">
          <Select id="emp-p" value={sizeId} onChange={(e) => setSizeId(e.target.value)}><option value="">Não sei</option>{sizes.filter((s) => s.active).map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</Select>
        </Field>
        <Field label="Artigo (mensagens: “na Acme”, “no Grupo X”)">
          <Segmented label="Artigo" value={gender} onChange={setGender} options={[{ value: "FEMININO", label: "a" }, { value: "MASCULINO", label: "o" }, { value: "SEM_ARTIGO", label: "sem" }]} />
        </Field>
        <Field label="Semana da prospecção" htmlFor="emp-w">
          <Select id="emp-w" value={weekId} onChange={(e) => setWeekId(e.target.value)}>
            <option value="" disabled>Escolha a semana</option>
            {weeks.map((w) => <option key={w.id} value={w.id}>{weekCode(w.number)} · {ddmm(w.startsOn)}–{ddmm(w.endsOn)}</option>)}
          </Select>
        </Field>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <span className="text-[13px] text-muted-foreground">Semana: a em que você prospectou, não a de hoje. As bloqueadas e as que já são suas são ignoradas. As parecidas entram como novas: confira antes.</span>
        <Button disabled={!ready || busy} onClick={submit}><Plus />Cadastrar {names.length} {names.length === 1 ? "empresa" : "empresas"}</Button>
      </div>
    </Panel>
  );
}
