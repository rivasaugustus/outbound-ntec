'use client';

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Panel, Segmented, Select, Table, TableWrap, Td, TextInput, Th, Tr } from "@/components/app/ui";
import { move } from "@/lib/ui/reorder";
import { ruleWords } from "@/lib/ui/rule-words";
import { isValidRegex, type DraftRule } from "../_utils/rules";
import type { Persona } from "../actions/personas";

type Props = {
  rules: DraftRule[]; personas: Persona[]; mode: "simple" | "adv"; dirty: boolean; busy: boolean;
  onMode: (m: "simple" | "adv") => void; onChange: (r: DraftRule[]) => void; onSave: () => void; onReset: () => void;
};

/** Ordered rules: the first that matches (job title, then headline) wins. */
export function RulesEditor({ rules, personas, mode, dirty, busy, onMode, onChange, onSave, onReset }: Props) {
  const set = (i: number, patch: Partial<DraftRule>) => onChange(rules.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const invalid = rules.some((r) => !isValidRegex(r.pattern));
  const add = () => onChange([...rules, { key: `new-${Date.now()}`, personaId: personas.find((p) => p.isDefault)?.id ?? personas[0]?.id ?? "", pattern: "" }]);
  return (
    <Panel
      title="Regras de sugestão"
      description="Avaliadas por prioridade, primeiro no cargo e depois no headline. A primeira que casar vence. O texto é comparado sem acento e em minúsculas."
      actions={<Segmented label="Modo" value={mode} onChange={onMode} options={[{ value: "simple", label: "Simples" }, { value: "adv", label: "Avançado (regex)" }]} />}
    >
      <TableWrap>
        <Table>
          <thead><tr><Th>Prioridade</Th><Th>{mode === "adv" ? "Expressão regular" : "Palavras que disparam"}</Th><Th>Persona</Th><Th /></tr></thead>
          <tbody>
            {rules.map((r, i) => {
              const words = ruleWords(r.pattern);
              return (
                <Tr key={r.key}>
                  <Td className="font-semibold text-heading tabular-nums">{i + 1}</Td>
                  <Td className="w-[55%]">
                    {mode === "adv" || !r.pattern ? (
                      <TextInput className="h-[30px] font-mono text-[13px]" aria-label={`Regra ${i + 1}`} aria-invalid={!isValidRegex(r.pattern)} value={r.pattern} onChange={(e) => set(i, { pattern: e.target.value })} />
                    ) : (
                      <span className="text-[13px]">{words.words.join(", ")} {words.conditional && <Badge tone="warn" title="Só vale quando o texto também cita outras palavras; veja no modo Avançado">com condição</Badge>}</span>
                    )}
                  </Td>
                  <Td>
                    <Select className="h-[30px] text-[13px]" aria-label={`Persona da regra ${i + 1}`} value={r.personaId} onChange={(e) => set(i, { personaId: e.target.value })}>
                      {personas.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                    </Select>
                  </Td>
                  <Td align="right" className="whitespace-nowrap">
                    <Button variant="ghost" size="icon-sm" aria-label={`Subir regra ${i + 1}`} disabled={i === 0} onClick={() => onChange(move(rules, i, -1))}><ArrowUp /></Button>
                    <Button variant="ghost" size="icon-sm" aria-label={`Descer regra ${i + 1}`} disabled={i === rules.length - 1} onClick={() => onChange(move(rules, i, 1))}><ArrowDown /></Button>
                    <Button variant="danger-ghost" size="icon-sm" aria-label={`Excluir regra ${i + 1}`} onClick={() => onChange(rules.filter((_, j) => j !== i))}><Trash2 /></Button>
                  </Td>
                </Tr>
              );
            })}
          </tbody>
        </Table>
      </TableWrap>
      <div className="mt-3 flex items-center justify-between gap-3">
        <Button variant="secondary" size="sm" onClick={add}><Plus />Nova regra</Button>
        <div className="flex items-center gap-2">
          {invalid && <span className="text-[13px] text-danger-text">Há regra vazia ou inválida.</span>}
          {dirty && <Button variant="secondary" disabled={busy} onClick={onReset}>Descartar</Button>}
          <Button disabled={!dirty || invalid || busy} onClick={onSave}>Salvar regras</Button>
        </div>
      </div>
    </Panel>
  );
}
