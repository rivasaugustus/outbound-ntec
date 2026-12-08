'use client';

import { useState } from "react";
import useSWR from "swr";

import { fetcher } from "@/lib/api-client";
import { useSectorTree } from "@/frontend/(user-protected)/setores/actions/taxonomy";
import { usePersonas } from "@/frontend/(user-protected)/personas/actions/personas";
import { sampleValues } from "@/lib/outbound/render-template";

import { ErrorState, Field, LoadingState, Select } from "@/components/app/ui";
import { PageHeader } from "@/components/app/shell/PageHeader";
import { useApp } from "@/components/app/shell/AppContext";
import { ResolvedStep, type Resolved } from "./_components/ResolvedStep";

// Modelos de mensagem (everyone, read-only): which text each step uses for a sector/subsector/persona.
export default function ModelosPage() {
  const { me } = useApp();
  const sectors = useSectorTree();
  const personas = usePersonas();
  const [f, setF] = useState({ sector: "", subsector: "", persona: "" });
  const qs = new URLSearchParams(Object.entries({ sectorId: f.sector, subsectorId: f.subsector, personaId: f.persona }).filter(([, v]) => v)).toString();
  const resolved = useSWR<Resolved[]>(`/api/message-templates/resolve${qs ? `?${qs}` : ""}`, fetcher);
  const sector = sectors.data?.find((s) => s.id === f.sector);

  return (
    <>
      <PageHeader sub="Somente leitura. Mostra qual texto cada combinação usa e de onde ele vem. Só o LO edita, em Cadência e mensagens." />
      <div className="grid gap-2.5 md:grid-cols-3">
        <Field label="Setor" htmlFor="m-s">
          <Select id="m-s" value={f.sector} onChange={(e) => setF({ ...f, sector: e.target.value, subsector: "" })}>
            <option value="">Nenhum (padrão)</option>
            {sectors.data?.filter((s) => s.active).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </Field>
        <Field label="Subsetor" htmlFor="m-ss">
          <Select id="m-ss" value={f.subsector} disabled={!sector?.subsectors.length} onChange={(e) => setF({ ...f, subsector: e.target.value })}>
            <option value="">Todos</option>
            {sector?.subsectors.filter((s) => s.active).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </Field>
        <Field label="Persona" htmlFor="m-p">
          <Select id="m-p" value={f.persona} onChange={(e) => setF({ ...f, persona: e.target.value })}>
            <option value="">Nenhuma</option>
            {personas.data?.filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </Select>
        </Field>
      </div>
      <p className="text-[13px] text-muted-foreground">Prévia com o contato de exemplo <b className="text-heading">Marina Coelho</b>, gerente de operações no Hospital Santa Aurora.</p>
      {resolved.error ? <ErrorState onRetry={() => resolved.mutate()} />
        : !resolved.data ? <LoadingState rows={3} />
        : resolved.data.map((r) => <ResolvedStep key={r.step.step} item={r} sample={sampleValues(me.name)} />)}
    </>
  );
}
