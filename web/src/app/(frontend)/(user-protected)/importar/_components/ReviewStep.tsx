'use client';

import { ChevronLeft, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, KpiStrip, Select, Table, TableWrap, Td, Th, Tr, type BadgeTone } from "@/components/app/ui";
import { ddmm } from "@/lib/date-only";
import { importCounts, isImportable, lotNote, type Choice } from "../_utils/import";
import type { ImportPreviewRow, ImportStatus } from "../actions/imports";

const SIT: Record<ImportStatus, [string, BadgeTone]> = {
  new: ["Novo", "ok"], duplicate: ["Já cadastrado", "outline"], filtered: ["Antes da data escolhida", "outline"], noDate: ["Sem data", "warn"], blocked: ["Empresa bloqueada", "danger"],
};

type Props = {
  rows: ImportPreviewRow[]; choices: Record<string, Choice>; companies: { id: string; name: string }[]; personas: { id: string; label: string }[];
  busy: boolean; onChoice: (key: string, c: Partial<Choice>) => void; onBack: () => void; onImport: () => void;
};

export function ReviewStep({ rows, choices, companies, personas, busy, onChoice, onBack, onImport }: Props) {
  const c = importCounts(rows);
  const selected = rows.filter((r) => isImportable(r.status) && choices[r.key]?.selected).length;
  const allNew = rows.filter((r) => isImportable(r.status));
  const allOn = allNew.length > 0 && allNew.every((r) => choices[r.key]?.selected);
  return (
    <>
      <KpiStrip items={[{ label: "Novos", value: c.new }, { label: "Já cadastrados", value: c.duplicate }, { label: "Fora do filtro", value: c.outOfFilter }, { label: "Com empresa bloqueada", value: c.blocked, alert: c.blocked > 0 }]} />
      <TableWrap>
        <Table>
          <thead>
            <tr>
              <Th><input type="checkbox" className="size-4 accent-ntec" aria-label="Selecionar todos os novos" checked={allOn} onChange={(e) => allNew.forEach((r) => onChoice(r.key, { selected: e.target.checked }))} /></Th>
              <Th>Nome</Th><Th>Headline</Th><Th>Conexão</Th><Th>Empresa</Th><Th>Persona sugerida</Th><Th>Situação</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const ch = choices[r.key]; const off = !isImportable(r.status);
              const note = r.company && ch?.companyId === r.company.id ? lotNote(r.lot) : null; // the suggested company's lot
              return (
                <Tr key={r.key} className={off ? "opacity-70" : ""}>
                  <Td><input type="checkbox" className="size-4 accent-ntec" disabled={off} checked={!off && !!ch?.selected} aria-label={`Importar ${r.name}`} onChange={(e) => onChoice(r.key, { selected: e.target.checked })} /></Td>
                  <Td className="font-semibold whitespace-nowrap text-heading">{r.name}</Td>
                  <Td className="max-w-[240px] text-[13px] text-muted-foreground">{r.headline}</Td>
                  <Td className="tabular-nums">{r.connectedAt ? ddmm(r.connectedAt) : "—"}</Td>
                  <Td>
                    <Select className="h-[30px] min-w-[170px] text-[13px]" disabled={off} aria-label={`Empresa de ${r.name}`} value={ch?.companyId ?? ""} onChange={(e) => onChoice(r.key, { companyId: e.target.value || null })}>
                      <option value="">{r.companyGuess ? `sem empresa (headline: ${r.companyGuess})` : "sem empresa"}</option>
                      {companies.map((co) => <option key={co.id} value={co.id}>{co.name}</option>)}
                    </Select>
                    {r.blockedNote && <div className="mt-1 text-xs text-danger-text">{r.blockedNote}</div>}
                    {note && <div className={note.warn ? "mt-1 text-xs text-warn-text" : "mt-1 text-xs text-muted-foreground"}>{note.text}</div>}
                  </Td>
                  <Td>
                    <Select className="h-[30px] min-w-[190px] text-[13px]" disabled={off} aria-label={`Persona de ${r.name}`} value={ch?.personaId ?? ""} onChange={(e) => onChoice(r.key, { personaId: e.target.value || null })}>
                      {personas.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                    </Select>
                  </Td>
                  <Td><Badge tone={SIT[r.status][1]}>{SIT[r.status][0]}</Badge></Td>
                </Tr>
              );
            })}
          </tbody>
        </Table>
      </TableWrap>
      <div className="flex items-center justify-between gap-3">
        <Button variant="ghost" onClick={onBack}><ChevronLeft />Voltar e colar de novo</Button>
        <Button size="lg" disabled={!selected || busy} onClick={onImport}><Upload />Importar {selected} {selected === 1 ? "novo contato" : "novos contatos"}</Button>
      </div>
    </>
  );
}
