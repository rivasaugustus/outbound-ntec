'use client';

import { useState } from "react";
import toast from "react-hot-toast";
import { Panel } from "@/components/app/ui";
import { BatchRegister, CompaniesByWeek } from "@/frontend/(user-protected)/empresas/_components";
import { ReviewStep, Stepper } from "@/frontend/(user-protected)/importar/_components";
import { initialChoices } from "@/frontend/(user-protected)/importar/_utils/import";
import type { PreviewRow, Prospection } from "@/frontend/(user-protected)/empresas/actions/companies";
import type { ImportPreviewRow } from "@/frontend/(user-protected)/importar/actions/imports";

// Empresas + Importar conexões (B3a) with sample data.
const tree = [{ id: "saude", name: "Saúde", active: true, subsectors: [{ id: "hosp", name: "Hospitais", active: true }] }, { id: "varejo", name: "Varejo", active: true, subsectors: [] }];
const sizes = [{ id: "m", label: "51 a 200", active: true }, { id: "g", label: "201 a 500", active: true }];
const weeks = [{ id: "w7", number: 7, startsOn: "2026-11-17T00:00:00.000Z", endsOn: "2026-11-21T00:00:00.000Z" }, { id: "w8", number: 8, startsOn: "2026-11-24T00:00:00.000Z", endsOn: "2026-11-28T00:00:00.000Z" }];
const preview: PreviewRow[] = [
  { name: "Padaria Real", nameKey: "a", status: "new", note: "Nova" },
  { name: "Supermercado Bom Preço Express", nameKey: "b", status: "similar", note: "Nova · parecida com: Rede Bom Preço" },
  { name: "Clínica Vida Plena", nameKey: "c", status: "free", note: "Já cadastrada (Clínica Vida Plena), livre: entra como sua" },
  { name: "Hospital Santa Aurora", nameKey: "d", status: "mine", note: "Já é sua (Hospital Santa Aurora)" },
  { name: "Mercadão Central", nameKey: "e", status: "blocked", note: "Bloqueada · Carla trabalha nela · libera em 21/02" },
];
const P = (id: string, name: string, week: number, contacts: number): Prospection => ({
  id, weekId: `w${week}`, prospectedOn: "", lastActivityAt: "", contacts, week: { number: week },
  company: { id, name, gender: "MASCULINO", sectorId: "saude", subsectorId: "hosp", sizeId: "m", sector: { name: "Saúde" }, subsector: { name: "Hospitais" }, size: { label: "51 a 200" } },
});
const R = (key: string, name: string, headline: string, status: ImportPreviewRow["status"], company: string | null, guess: string | null = null): ImportPreviewRow => ({
  key, name, headline, connectedAt: "2026-11-26", jobTitle: headline.split(" na ")[0], status,
  company: company ? { id: company, name: company } : null, companyGuess: guess, blockedNote: status === "blocked" ? "Bloqueada · Carla trabalha nela" : null, persona: { id: "op", label: "Owner da Operação" },
  lot: company ? { number: 2, expected: true } : null,
});
const rows = [
  R("1", "Leticia Moraes", "Gerente de Operações na Hospital São Lucas do Vale", "new", "Hospital São Lucas do Vale"),
  R("2", "Thiago Rocha", "Consultor independente", "new", null),
  R("3", "Amanda Furtado", "Analista de Melhoria Contínua na Química Paulista", "new", null, "Química Paulista"),
  R("4", "Pedro Antunes Filho", "Sócio-diretor na Mercadão Central Ltda", "blocked", "Mercadão Central"),
  R("5", "Marina Coelho", "Gerente de Operações no Hospital Santa Aurora", "duplicate", "Hospital Santa Aurora"),
];

export function GalleryProspeccao() {
  const [text, setText] = useState(preview.map((p) => p.name).join("\n"));
  const [choices, setChoices] = useState(initialChoices(rows));
  return (
    <>
      <Panel title="Tela: Empresas (B3a)">
        <div className="flex flex-col gap-[18px]">
          <BatchRegister text={text} onText={setText} preview={preview} loading={false} tree={tree} sizes={sizes} weeks={[...weeks].reverse()} onRegister={async () => { toast.success("3 empresas cadastradas em S08. Agora são 11 de 10."); }} />
          <CompaniesByWeek list={[P("a", "Hospital Santa Aurora", 8, 4), P("b", "Clínica Vida Plena", 8, 0), P("c", "TransVale Logística", 7, 6)]} currentWeek={8} target={10} weeks={[...weeks].reverse()} onEdit={(p) => toast(`Editar ${p.company.name}`)} onMove={async (ids, w) => { toast.success(`${ids.length} movida(s) para ${w}.`); }} />
        </div>
      </Panel>
      <Panel title="Tela: Importar conexões (B3a)">
        <div className="flex flex-col gap-[18px]">
          <Stepper step={2} />
          <ReviewStep rows={rows} choices={choices} companies={[{ id: "Hospital São Lucas do Vale", name: "Hospital São Lucas do Vale" }, { id: "Mercadão Central", name: "Mercadão Central" }]}
            personas={[{ id: "op", label: "Owner da Operação" }, { id: "ex", label: "Patrocinador Executivo" }]} busy={false}
            onChoice={(k, c) => setChoices((cs) => ({ ...cs, [k]: { ...cs[k], ...c } }))} onBack={() => toast("Voltar")} onImport={() => toast.success("Importados.")} />
        </div>
      </Panel>
    </>
  );
}
