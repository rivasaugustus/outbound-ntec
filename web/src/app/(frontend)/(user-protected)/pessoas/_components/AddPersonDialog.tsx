'use client';

import { useState } from "react";
import type { Role } from "@/generated/prisma/enums";
import { Button } from "@/components/ui/button";
import { Dialog, Field, TextInput } from "@/components/app/ui";
import { emailInDomain } from "../_utils/people";
import { RoleChecks } from "./RoleChecks";

export function AddPersonDialog({ open, onOpenChange, domain, cycleCode, onAdd }: {
  open: boolean; onOpenChange: (o: boolean) => void; domain: string; cycleCode: string;
  onAdd: (p: { displayName: string; email: string; roles: Role[] }) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [roles, setRoles] = useState<Role[]>([]);
  const [busy, setBusy] = useState(false);
  const badEmail = email.trim() !== "" && !emailInDomain(email, domain);

  const close = (o: boolean) => { if (!o) { setName(""); setEmail(""); setRoles([]); } onOpenChange(o); };
  const submit = async () => {
    setBusy(true);
    try { await onAdd({ displayName: name.trim(), email: email.trim().toLowerCase(), roles }); close(false); } catch { /* page shows the error */ } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onOpenChange={close} title="Adicionar pessoa" description="A pessoa pode ser cadastrada antes do primeiro login."
      footer={<><Button variant="secondary" onClick={() => close(false)}>Cancelar</Button><Button disabled={!name.trim() || !email.trim() || badEmail || busy} onClick={submit}>Adicionar</Button></>}>
      <Field label="Nome" htmlFor="pp-n"><TextInput id="pp-n" value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <Field label="E-mail" htmlFor="pp-e" hint={`Só e-mails @${domain}.`} error={badEmail ? `Use um e-mail @${domain}.` : undefined}>
        <TextInput id="pp-e" type="email" placeholder={`nome@${domain}`} value={email} aria-invalid={badEmail} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <Field label={`Papéis no ciclo ${cycleCode}`}><RoleChecks inline value={roles} onChange={setRoles} /></Field>
    </Dialog>
  );
}
