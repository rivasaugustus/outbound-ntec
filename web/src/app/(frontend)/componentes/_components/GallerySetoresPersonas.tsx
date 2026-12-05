'use client';

import { useState } from "react";
import toast from "react-hot-toast";
import { Panel } from "@/components/app/ui";
import { SectorsPanel, SizesPanel } from "@/frontend/(user-protected)/setores/_components";
import { PersonaCards, RulesEditor, SuggestTester } from "@/frontend/(user-protected)/personas/_components";
import { draftsFrom } from "@/frontend/(user-protected)/personas/_utils/rules";
import type { Sector, CompanySize } from "@/frontend/(user-protected)/setores/actions/taxonomy";
import type { Persona } from "@/frontend/(user-protected)/personas/actions/personas";

// Setores e portes + Personas (B2c) with sample data (persona rules = the NTec seed).
const sub = (id: string, name: string, companies: number, active = true, pain: string | null = null) => ({ id, name, sort: 0, active, companies, pain });
const sectors: Sector[] = [
  { ...sub("saude", "Saúde", 42, true, "a fila de atendimento sem previsibilidade"), subsectors: [sub("hosp", "Hospitais", 18, true, "a ocupação de leitos controlada em planilha"), sub("clin", "Clínicas", 9)] },
  { ...sub("varejo", "Varejo", 31), subsectors: [] },
  { ...sub("energia", "Energia", 0, false), subsectors: [] },
];
const sizes: CompanySize[] = ["Micro", "Pequena", "Média", "Grande"].map((l, i) => ({ id: l, code: l.toLowerCase(), label: l, sort: i * 10, active: true, companies: i === 0 ? 0 : 10 * i }));
const w = (alt: string) => `(?<![a-z0-9])(${alt})(?![a-z0-9])`;
const personas: Persona[] = [
  { id: "proc", code: "owner_processo", label: "Owner do Processo", sort: 1, isDefault: false, active: true, rules: [{ id: "r5", pattern: w("analista(s)?|assistente(s)?|especialista(s)?|supervisor(a|es|as)?"), priority: 5 }] },
  { id: "op", code: "owner_operacao", label: "Owner da Operação", sort: 2, isDefault: true, active: true, rules: [{ id: "r3", pattern: w("gerente(s)?|head(s)?|gestor(a|es|as)?"), priority: 3 }, { id: "r4", pattern: "^(?=.*(operac|logistic|producao)).*" + w("coordenador(a|es|as)?"), priority: 4 }] },
  { id: "exec", code: "patrocinador_executivo", label: "Patrocinador Executivo", sort: 3, isDefault: false, active: true, rules: [{ id: "r2", pattern: w("ceo|coo|cfo|presidente(s)?|diretor(a|es|as)?|soci(o|a|os|as)|fundador(a|es|as)?"), priority: 2 }] },
  { id: "tec", code: "owner_tecnologia", label: "Owner da Tecnologia", sort: 4, isDefault: false, active: true, rules: [{ id: "r1", pattern: w("cio|cto|ti|sistemas|tecnologia|tech lead|arquitet(o|a|os|as)"), priority: 1 }] },
];

export function GallerySetoresPersonas() {
  const [rules, setRules] = useState(draftsFrom(personas));
  const [mode, setMode] = useState<"simple" | "adv">("simple");
  return (
    <>
      <Panel title="Tela: Setores e portes (B2c)">
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <SectorsPanel sectors={sectors} onMove={() => toast("Ordem salva.")} onToggle={() => toast("Salvo.")} onAddSub={(p) => toast(`Novo subsetor de ${p.name}`)} onDelete={(s) => toast(`Excluir ${s.name}`)} onPain={(s) => toast(`Dor de ${s.name}`)} />
          <SizesPanel sizes={sizes} onMove={() => toast("Ordem salva.")} onToggle={() => toast("Salvo.")} onAdd={async () => { toast.success("Porte criado."); }} onDelete={(s) => toast(`Excluir ${s.label}`)} />
        </div>
      </Panel>
      <Panel title="Tela: Personas (B2c)">
        <div className="flex flex-col gap-[18px]">
          <PersonaCards personas={personas} onMakeDefault={(p) => toast(`${p.label} padrão`)} onToggle={() => toast("Salvo.")} />
          <SuggestTester rules={rules} personas={personas} />
          <RulesEditor rules={rules} personas={personas} mode={mode} dirty={rules !== draftsFrom(personas) && rules.length !== 5} busy={false}
            onMode={setMode} onChange={setRules} onSave={() => toast.success("Regras salvas.")} onReset={() => setRules(draftsFrom(personas))} />
        </div>
      </Panel>
    </>
  );
}
