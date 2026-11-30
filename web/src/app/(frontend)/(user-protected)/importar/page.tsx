'use client';

import { useMemo, useState } from "react";
import toast from "react-hot-toast";

import { commitImport, previewImport, type ImportPreviewRow, type ImportResult } from "./actions/imports";
import { useProspections } from "@/frontend/(user-protected)/empresas/actions/companies";
import { usePersonas } from "@/frontend/(user-protected)/personas/actions/personas";
import { initialChoices, toCommitRows, type Choice } from "./_utils/import";
import { addDays, todayYmd } from "@/lib/date-only";

import { PageHeader } from "@/components/app/shell/PageHeader";
import { DoneStep, PasteStep, ReviewStep, Stepper } from "./_components";

const report = (e: unknown) => toast.error(e instanceof Error ? e.message : "Não foi possível continuar.");

// Importar conexões (hunter, B7): paste the LinkedIn connections page → review → import.
export default function ImportarPage() {
  const companies = useProspections();
  const personas = usePersonas();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [text, setText] = useState("");
  const [fromDate, setFromDate] = useState(() => addDays(todayYmd(), -14));
  const [rows, setRows] = useState<ImportPreviewRow[]>([]);
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const [nothing, setNothing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);

  const myCompanies = useMemo(() => {
    const seen = new Map<string, string>();
    for (const p of companies.data ?? []) seen.set(p.company.id, p.company.name);
    return [...seen].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  }, [companies.data]);

  const read = async () => {
    setBusy(true);
    try {
      const r = await previewImport(text, fromDate || null);
      setNothing(r.length === 0);
      if (r.length) { setRows(r); setChoices(initialChoices(r)); setStep(2); }
    } catch (e) { report(e); } finally { setBusy(false); }
  };
  const doImport = async () => {
    setBusy(true);
    try { const res = await commitImport(toCommitRows(rows, choices)); setResult(res); setStep(3); toast.success(`${res.imported} contatos importados.`); await companies.mutate(); }
    catch (e) { report(e); } finally { setBusy(false); }
  };
  const reset = () => { setStep(1); setText(""); setRows([]); setResult(null); setNothing(false); };

  return (
    <>
      <PageHeader sub="Só entram conexões aceitas no LinkedIn. O preenchimento automático só completa campos vazios e, na dúvida, deixa em branco." />
      <Stepper step={step} />
      {step === 1 && <PasteStep text={text} fromDate={fromDate} nothing={nothing} busy={busy} onText={(t) => { setText(t); setNothing(false); }} onFromDate={setFromDate} onRead={read} />}
      {step === 2 && (
        <ReviewStep rows={rows} choices={choices} companies={myCompanies} personas={(personas.data ?? []).filter((p) => p.active)} busy={busy}
          onChoice={(key, c) => setChoices((cs) => ({ ...cs, [key]: { ...cs[key], ...c } }))} onBack={() => setStep(1)} onImport={doImport} />
      )}
      {step === 3 && result && <DoneStep result={result} onMore={reset} />}
    </>
  );
}
