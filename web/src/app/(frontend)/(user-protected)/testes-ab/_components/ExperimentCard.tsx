'use client';

import { useState } from "react";
import { leaderOf, PHASE, smallSampleText, STATUS, weeksLabel } from "../_utils/testes-ab";
import type { Experiment, ExperimentStatus } from "../actions/testes-ab";
import { Pencil, Trash2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Banner, Field, Panel, Select, Textarea } from "@/components/app/ui";
import { VariantCard } from "./VariantCard";

export type CardActions = {
  /** absent in a closed cycle (weeks and hunters are locked; status and conclusion stay editable) */
  onEdit?: () => void; onDelete: () => void;
  onSave: (patch: { status?: ExperimentStatus; conclusion?: string | null }) => Promise<void>;
};

/** A test: both variants side by side, the small-sample warning and the conclusion (LO edits). */
export function ExperimentCard({ e, actions }: { e: Experiment; actions?: CardActions }) {
  const [conclusion, setConclusion] = useState(e.conclusion ?? "");
  const [busy, setBusy] = useState(false);
  const lead = leaderOf(e.variants);
  const dirty = conclusion.trim() !== (e.conclusion ?? "");
  const save = async (patch: Parameters<CardActions["onSave"]>[0]) => {
    setBusy(true);
    try { await actions!.onSave(patch); } catch { /* toast */ } finally { setBusy(false); }
  };
  return (
    <Panel
      title={e.name}
      description={<>{e.description ? `${e.description} · ` : ""}{weeksLabel(e)} · {PHASE[e.phase]}</>}
      actions={(
        <div className="flex items-center gap-2">
          {actions ? (
            <>
              <Select aria-label={`Status de ${e.name}`} className="h-8 w-auto" value={e.status} disabled={busy} onChange={(ev) => save({ status: ev.target.value as ExperimentStatus })}>
                {(Object.keys(STATUS) as ExperimentStatus[]).map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}
              </Select>
              {e.status !== "FINISHED" && actions.onEdit && <Button variant="outline" size="sm" onClick={actions.onEdit}><Pencil />Editar</Button>}
              <Button variant="ghost" size="icon" aria-label={`Excluir ${e.name}`} onClick={actions.onDelete}><Trash2 /></Button>
            </>
          ) : <Badge tone={STATUS[e.status].tone}>{STATUS[e.status].label}</Badge>}
        </div>
      )}>
      <div className="flex flex-col gap-3">
        <div className="grid gap-3 md:grid-cols-2">{e.variants.map((v) => <VariantCard key={v.id} v={v} lead={v.id === lead} />)}</div>
        {e.smallSample && <Banner icon={<TriangleAlert />}>{smallSampleText(e)}</Banner>}
        <Field label="Conclusão" htmlFor={`ab-c-${e.id}`}>
          <Textarea id={`ab-c-${e.id}`} rows={2} readOnly={!actions} value={conclusion} onChange={(ev) => setConclusion(ev.target.value)}
            placeholder={actions ? "Escreva a conclusão quando encerrar o teste" : "Ainda sem conclusão"} />
        </Field>
        {actions && dirty && (
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setConclusion(e.conclusion ?? "")}>Descartar</Button>
            <Button size="sm" disabled={busy} onClick={() => save({ conclusion: conclusion.trim() || null })}>Salvar conclusão</Button>
          </div>
        )}
      </div>
    </Panel>
  );
}
