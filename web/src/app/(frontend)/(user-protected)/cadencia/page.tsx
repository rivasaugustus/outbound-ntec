'use client';

import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { FileText, ListOrdered } from "lucide-react";

import { deactivateTemplate, saveCadence, saveTemplate, useActiveTemplates, useCadence, type Step } from "./actions/cadence";
import { useSectorTree } from "@/frontend/(user-protected)/setores/actions/taxonomy";
import { usePersonas } from "@/frontend/(user-protected)/personas/actions/personas";
import { inheritedTemplate, matrixColumns, ownTemplate } from "./_utils/matrix";
import { sampleValues } from "@/lib/outbound/render-template";

import { ErrorState, LoadingState, PillTabs } from "@/components/app/ui";
import { PageHeader } from "@/components/app/shell/PageHeader";
import { useApp } from "@/components/app/shell/AppContext";
import { HistoryDialog, MessagesMatrix, StepsEditor, TemplateEditor } from "./_components";

const report = (e: unknown) => toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");

// Cadência e mensagens (LO): one cadence structure (B8); sector/persona change only the text.
export default function CadenciaPage() {
  const { me } = useApp();
  const cadence = useCadence();
  const templates = useActiveTemplates();
  const sectors = useSectorTree();
  const personas = usePersonas();
  const [tab, setTab] = useState<"steps" | "msgs">("steps");
  const [pick, setPick] = useState({ sector: "", subsector: "", persona: "" });
  const [cell, setCell] = useState<{ step: number; col: string } | null>({ step: 1, col: "default" });
  const [history, setHistory] = useState(false);

  const sector = sectors.data?.find((s) => s.id === pick.sector) ?? null;
  const subsector = sector?.subsectors.find((s) => s.id === pick.subsector) ?? null;
  const persona = personas.data?.find((p) => p.id === pick.persona) ?? null;
  const columns = useMemo(() => matrixColumns(sector, subsector, persona ? { id: persona.id, label: persona.label } : null), [sector, subsector, persona]);
  const activeSteps = (cadence.data?.steps ?? []).filter((s) => s.active);
  const col = columns.find((c) => c.key === cell?.col) ?? columns[0];
  const step = activeSteps.find((s) => s.step === cell?.step) ?? activeSteps[0];
  const own = step && templates.data ? ownTemplate(templates.data, step.step, col) : undefined;
  const inherited = step && templates.data ? inheritedTemplate(templates.data, step.step, col) : null;
  const combo = { sectorId: col.sectorId, personaId: col.personaId };

  const onSaveSteps = async (steps: Step[]) => {
    try { await saveCadence(steps); toast.success("Cadência salva."); await cadence.mutate(); } catch (e) { report(e); throw e; }
  };
  const onSaveText = async (body: string) => {
    try { const t = await saveTemplate(step!.step, combo, body); toast.success(`Versão v${t.version} salva e ativada.`); await templates.mutate(); } catch (e) { report(e); throw e; }
  };
  const onRemoveOwn = async () => {
    try { await deactivateTemplate(own!.id); toast.success("Texto próprio removido; a combinação volta a herdar."); await templates.mutate(); } catch (e) { report(e); }
  };

  const error = cadence.error || templates.error || sectors.error || personas.error;
  return (
    <>
      <PageHeader sub="Uma estrutura de cadência para todos. Setor, persona e variante mudam só o texto." />
      <PillTabs label="Seção" value={tab} onChange={setTab} options={[
        { value: "steps", label: <span className="flex items-center gap-1.5"><ListOrdered className="size-4" />Passos da cadência</span> },
        { value: "msgs", label: <span className="flex items-center gap-1.5"><FileText className="size-4" />Mensagens</span> },
      ]} />
      {error ? <ErrorState onRetry={() => { cadence.mutate(); templates.mutate(); }} />
        : !cadence.data || !templates.data || !sectors.data || !personas.data ? <LoadingState rows={3} />
        : tab === "steps" ? <StepsEditor steps={cadence.data.steps} inProgress={cadence.data.inProgress} onSave={onSaveSteps} />
        : (
          <>
            <MessagesMatrix steps={activeSteps} templates={templates.data} columns={columns} selected={cell} onSelect={(s, c) => setCell({ step: s, col: c })}
              pickers={{
                sectors: sectors.data.filter((s) => s.active).map((s) => ({ id: s.id, label: s.name })),
                subsectors: (sector?.subsectors ?? []).filter((s) => s.active).map((s) => ({ id: s.id, label: s.name })),
                personas: personas.data.filter((p) => p.active).map((p) => ({ id: p.id, label: p.label })),
                ...pick,
                set: (k, v) => setPick((p) => ({ ...p, [k]: v, ...(k === "sector" ? { subsector: "" } : {}) })),
              }} />
            {step && (
              <TemplateEditor key={`${step.step}|${col.key}|${col.sectorId}|${col.personaId}|${own?.id ?? "none"}`} step={step} columnLabel={col.label}
                own={own} inherited={inherited} isDefault={!col.sectorId && !col.personaId}
                sample={sampleValues(me.name)} onSave={onSaveText} onRemoveOwn={onRemoveOwn} onHistory={() => setHistory(true)} />
            )}
          </>
        )}
      {history && step && <HistoryDialog step={step.step} combo={combo} onOpenChange={(o) => !o && setHistory(false)} />}
    </>
  );
}
