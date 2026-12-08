'use client';

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { Panel, TextInput } from "@/components/app/ui";
import { testDrafts, type DraftRule } from "../_utils/rules";
import type { Persona } from "../actions/personas";

/** "Testar a sugestão" against the rules as they are in the editor (saved or not). */
export function SuggestTester({ rules, personas }: { rules: DraftRule[]; personas: Persona[] }) {
  const [text, setText] = useState("Diretor de TI");
  const r = text.trim() ? testDrafts(text, rules, personas) : null;
  return (
    <Panel title="Testar a sugestão" description="Digite um cargo ou headline e veja qual persona o sistema sugere com as regras abaixo (inclusive as ainda não salvas).">
      <div className="grid items-center gap-3 md:grid-cols-2">
        <TextInput aria-label="Cargo para testar" value={text} onChange={(e) => setText(e.target.value)} />
        <div className="flex items-center gap-2" aria-live="polite">
          {r && <><ArrowRight className="size-4" aria-hidden /><b className="text-heading">{r.label}</b>
            <span className="text-[13px] text-muted-foreground">{r.rule ? `regra ${r.rule}` : "nenhuma regra casou: usa a padrão"}</span></>}
          {!r && text.trim() && <span className="text-[13px] text-danger-text">Defina uma persona padrão ativa.</span>}
        </div>
      </div>
    </Panel>
  );
}
