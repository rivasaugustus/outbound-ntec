'use client';

import { useState } from "react";
import type { GrammaticalGender } from "@/generated/prisma/enums";
import { Button } from "@/components/ui/button";
import { Dialog, Field, Segmented, Select, TextInput } from "@/components/app/ui";
import { SectorFields, type SectorTree } from "@/components/app/SectorFields";
import type { Prospection } from "../actions/companies";

export type CompanyEdit = { name: string; sectorId: string; subsectorId: string | null; sizeId: string | null; gender: GrammaticalGender };

/** Render with a `key` per company so it starts from its values. */
export function EditCompanyDialog({ item, tree, sizes, onOpenChange, onSave }: {
  item: Prospection | null; tree: SectorTree; sizes: { id: string; label: string; active: boolean }[];
  onOpenChange: (o: boolean) => void; onSave: (id: string, v: CompanyEdit) => Promise<void>;
}) {
  const c = item?.company;
  const [name, setName] = useState(c?.name ?? "");
  const [sector, setSector] = useState({ sectorId: c?.sectorId ?? "", subsectorId: c?.subsectorId ?? "" });
  const [sizeId, setSizeId] = useState(c?.sizeId ?? "");
  const [gender, setGender] = useState<GrammaticalGender>(c?.gender ?? "SEM_ARTIGO");
  const [busy, setBusy] = useState(false);
  if (!item || !c) return null;
  const save = async () => {
    setBusy(true);
    try { await onSave(c.id, { name: name.trim(), sectorId: sector.sectorId, subsectorId: sector.subsectorId || null, sizeId: sizeId || null, gender }); onOpenChange(false); }
    catch { /* toast */ } finally { setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={onOpenChange} title={`Editar ${c.name}`} description="A mudança vale para todos os contatos desta empresa."
      footer={<><Button variant="secondary" onClick={() => onOpenChange(false)}>Cancelar</Button><Button disabled={!name.trim() || !sector.sectorId || busy} onClick={save}>Salvar</Button></>}>
      <Field label="Nome" htmlFor="ec-n"><TextInput id="ec-n" value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <div className="grid gap-3 md:grid-cols-2"><SectorFields tree={tree} idPrefix="ec" {...sector} onChange={setSector} /></div>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Porte" htmlFor="ec-p"><Select id="ec-p" value={sizeId} onChange={(e) => setSizeId(e.target.value)}><option value="">Não sei</option>{sizes.filter((s) => s.active || s.id === sizeId).map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</Select></Field>
        <Field label="Artigo"><Segmented label="Artigo" value={gender} onChange={setGender} options={[{ value: "FEMININO", label: "a" }, { value: "MASCULINO", label: "o" }, { value: "SEM_ARTIGO", label: "sem" }]} /></Field>
      </div>
    </Dialog>
  );
}
