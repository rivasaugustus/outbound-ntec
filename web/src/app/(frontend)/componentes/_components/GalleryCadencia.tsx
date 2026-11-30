'use client';

import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { Panel } from "@/components/app/ui";
import { MessagesMatrix, StepsEditor, TemplateEditor } from "@/frontend/(user-protected)/cadencia/_components";
import { inheritedTemplate, matrixColumns, ownTemplate } from "@/frontend/(user-protected)/cadencia/_utils/matrix";
import { ResolvedStep } from "@/frontend/(user-protected)/modelos/_components/ResolvedStep";
import { AutoBlocksTable, ManualBlocksTable } from "@/frontend/(user-protected)/bloqueios/_components";
import { sampleValues } from "@/lib/outbound/render-template";
import type { Step, Template } from "@/frontend/(user-protected)/cadencia/actions/cadence";

// Cadência e mensagens, Modelos, Bloqueios (B2d) with sample data.
const steps: Step[] = [
  { step: 1, label: "LinkedIn 1", channel: "LINKEDIN", offsetBusinessDays: 0, active: true },
  { step: 2, label: "WhatsApp 1", channel: "WHATSAPP", offsetBusinessDays: 1, active: true },
  { step: 3, label: "LinkedIn 2", channel: "LINKEDIN", offsetBusinessDays: 1, active: true },
];
const T = (id: string, step: number, code: string, body: string, sectorId: string | null = null, version = 1): Template => ({
  id, code, version, step, body, active: true, createdAt: "2026-11-20T15:00:00.000Z", sectorId, personaId: null, experimentVariantId: null,
  sector: sectorId ? { id: sectorId, name: "Saúde", parentId: null } : null, persona: null,
});
const templates = [
  T("d1", 1, "IN01", "Olá, [FIRST NAME]! Tudo bem?\n\nSou [NOME], [CONSULTOR] da Poli Júnior. Vi que você atua como [CARGO] [NA_EMPRESA] e queria trocar uma ideia rápida.", null, 3),
  T("s1", 1, "IN01-3f9a2c1b", "Olá, [FIRST NAME]! [RAPPORT]\n\nNa saúde, [DOR_DO_SETOR] é comum. Podemos conversar na [DIA_SUGERIDO]?", "saude", 2),
  T("d2", 2, "WT01", "[SAUDACAO], [FIRST NAME]! Aqui é [NOME], da Poli Júnior. Te mandei uma mensagem no LinkedIn; [OBRIGADO] pela atenção!"),
];
const sectors = [{ id: "saude", label: "Saúde" }];

export function GalleryCadencia() {
  const [cell, setCell] = useState<{ step: number; col: string }>({ step: 1, col: "sector" });
  const columns = useMemo(() => matrixColumns({ id: "saude", name: "Saúde" }, null, null), []);
  const col = columns.find((c) => c.key === cell.col)!;
  const step = steps.find((s) => s.step === cell.step)!;
  const sample = sampleValues("Ana Ribeiro", "FEMININO");
  return (
    <>
      <Panel title="Tela: Cadência e mensagens (B2d)">
        <div className="flex flex-col gap-[18px]">
          <StepsEditor steps={steps} inProgress={412} onSave={async () => { toast.success("Cadência salva."); }} />
          <MessagesMatrix steps={steps} templates={templates} columns={columns} selected={cell} onSelect={(s, c) => setCell({ step: s, col: c })}
            pickers={{ sectors, subsectors: [], personas: [{ id: "own", label: "Owner da Operação" }], sector: "saude", subsector: "", persona: "", set: () => {} }} />
          <TemplateEditor key={`${cell.step}|${cell.col}`} step={step} columnLabel={col.label} own={ownTemplate(templates, step.step, col)} inherited={inheritedTemplate(templates, step.step, col)}
            isDefault={col.key === "default"} sample={sample} onSave={async () => { toast.success("Versão salva."); }} onRemoveOwn={() => toast("Removido.")} onHistory={() => toast("Histórico")} />
        </div>
      </Panel>
      <Panel title="Tela: Modelos de mensagem (B2d)">
        <div className="flex flex-col gap-3">
          <ResolvedStep item={{ step: steps[0], template: templates[1], origin: "sector" }} sample={sample} />
          <ResolvedStep item={{ step: steps[2], template: null, origin: null }} sample={sample} />
        </div>
      </Panel>
      <Panel title="Tela: Bloqueios (B2d)">
        <div className="flex flex-col gap-3">
          <ManualBlocksTable onRemove={(b) => toast(`Remover ${b.company.name}`)} blocks={[
            { id: "b1", reason: "Já é cliente", until: null, createdAt: "2026-11-10T12:00:00.000Z", company: { id: "c1", name: "Rede Bom Preço" }, createdBy: { id: "g", displayName: "Gabriel Lima" } },
            { id: "b2", reason: "Card aberto no Pipedrive", until: "2027-02-28T00:00:00.000Z", createdAt: "2026-11-21T12:00:00.000Z", company: { id: "c2", name: "TransVale Logística" }, createdBy: { id: "g", displayName: "Gabriel Lima" } },
          ]} />
          <AutoBlocksTable blocks={[{ lastActivityAt: "2026-11-25T14:00:00.000Z", freesAt: "2027-02-23T14:00:00.000Z", company: { id: "c3", name: "Hospital Santa Aurora" }, member: { id: "a", displayName: "Ana Ribeiro" } }]} />
        </div>
      </Panel>
    </>
  );
}
