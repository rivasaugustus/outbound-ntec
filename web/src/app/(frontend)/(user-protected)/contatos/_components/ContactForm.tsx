'use client';

import { useState } from "react";
import { contactPatch, formOf, type ContactForm as Form } from "../_utils/contacts";
import type { ContactDetail, ContactPatch } from "../actions/contacts";

import { Button } from "@/components/ui/button";
import { Badge, Checkbox, Field, Select, TextInput } from "@/components/app/ui";

type Option = { id: string; name: string };

/** "Dados" section of the contact drawer. Calls onSave only with the changed fields; nothing changed = just close. */
export function ContactForm({ detail, companies, personas, busy, onSave, onCancel }: {
  detail: Pick<ContactDetail, "contact" | "status" | "cadenceStartOn">; companies: Option[]; personas: Option[]; busy: boolean;
  onSave: (patch: ContactPatch | null) => void; onCancel: () => void;
}) {
  const [f, setF] = useState<Form>(() => formOf(detail));
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((s) => ({ ...s, [k]: v }));
  const suggested = !detail.contact.personaConfirmed && !!detail.contact.persona;
  const startsCadence = !detail.contact.company && detail.status === "WAITING" && !detail.cadenceStartOn;
  // the current company stays selectable even if it is no longer in the hunter's list
  const options = detail.contact.company && !companies.some((c) => c.id === detail.contact.company!.id)
    ? [{ id: detail.contact.company.id, name: detail.contact.company.name }, ...companies] : companies;

  return (
    <form className="flex flex-col gap-3.5" onSubmit={(e) => { e.preventDefault(); onSave(contactPatch(detail, f)); }}>
      <h3>Dados</h3>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Nome" htmlFor="cd-name"><TextInput id="cd-name" required value={f.name} onChange={(e) => set("name", e.target.value)} /></Field>
        <Field label="Cargo" htmlFor="cd-job"><TextInput id="cd-job" placeholder="sem cargo" value={f.jobTitle} onChange={(e) => set("jobTitle", e.target.value)} /></Field>
        <Field label="Empresa" htmlFor="cd-company" hint={startsCadence && f.companyId ? "Ao salvar, a cadência deste contato começa hoje." : undefined}>
          <Select id="cd-company" value={f.companyId} onChange={(e) => set("companyId", e.target.value)}>
            <option value="">sem empresa</option>
            {options.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="Telefone" htmlFor="cd-phone"><TextInput id="cd-phone" placeholder="sem telefone" value={f.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
        <Field
          label={<span className="inline-flex items-center gap-1.5">Persona {suggested && <Badge tone="dashed">sugerida</Badge>}</span>} htmlFor="cd-persona"
          hint={suggested ? "Sugerida pelo cargo. Ao salvar, fica confirmada e a análise passa a usar esta." : undefined}
        >
          <Select id="cd-persona" value={f.personaId} onChange={(e) => set("personaId", e.target.value)}>
            {!f.personaId && <option value="">—</option>}
            {personas.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
        </Field>
        <Field label="WhatsApp">
          <Checkbox label="Sem WhatsApp (pula os toques de WhatsApp)" checked={f.noWhatsapp} onChange={(e) => set("noWhatsapp", e.target.checked)} />
        </Field>
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={busy}>Salvar alterações</Button>
      </div>
    </form>
  );
}
