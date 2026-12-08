'use client';

import { useMemo, useState } from "react";
import toast from "react-hot-toast";

import { saveRules, updatePersona, usePersonas } from "./actions/personas";
import { draftsFrom, toPayload, type DraftRule } from "./_utils/rules";

import { ErrorState, LoadingState } from "@/components/app/ui";
import { PageHeader } from "@/components/app/shell/PageHeader";
import { PersonaCards, RulesEditor, SuggestTester } from "./_components";

const report = (e: unknown) => toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");

// Personas (LO, B14): suggested from the job title; the hunter can correct; analysis uses the corrected one.
export default function PersonasPage() {
  const personas = usePersonas();
  const saved = useMemo(() => draftsFrom(personas.data ?? []), [personas.data]);
  const [rules, setRules] = useState<DraftRule[]>(saved);
  const [seen, setSeen] = useState(saved);
  if (saved !== seen) { setSeen(saved); setRules(saved); }
  const [mode, setMode] = useState<"simple" | "adv">("simple");
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(toPayload(rules)) !== JSON.stringify(toPayload(saved));

  const onSave = async () => {
    setBusy(true);
    try { await saveRules(toPayload(rules)); toast.success("Regras salvas. Valem para os próximos contatos importados."); await personas.mutate(); }
    catch (e) { report(e); } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader sub="A persona é sugerida pelo cargo e o hunter pode corrigir. A análise usa a persona corrigida." />
      {personas.error ? <ErrorState onRetry={() => personas.mutate()} />
        : !personas.data ? <LoadingState rows={3} />
        : (
          <>
            <PersonaCards
              personas={personas.data}
              onMakeDefault={async (p) => { try { await updatePersona(p.id, { isDefault: true }); toast.success(`${p.label} é a nova padrão.`); await personas.mutate(); } catch (e) { report(e); } }}
              onToggle={async (p, active) => { try { await updatePersona(p.id, { active }); await personas.mutate(); } catch (e) { report(e); } }}
            />
            <SuggestTester rules={rules} personas={personas.data} />
            <RulesEditor rules={rules} personas={personas.data} mode={mode} dirty={dirty} busy={busy} onMode={setMode} onChange={setRules} onSave={onSave} onReset={() => setRules(saved)} />
          </>
        )}
    </>
  );
}
