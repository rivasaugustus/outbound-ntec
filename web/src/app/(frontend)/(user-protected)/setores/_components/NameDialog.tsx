'use client';

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, Field, TextInput } from "@/components/app/ui";

/** "Novo setor" / "Novo subsetor". Render with a `key` so it starts empty. */
export function NameDialog({ title, confirm, onOpenChange, onSave }: {
  title: string | null; confirm: string; onOpenChange: (o: boolean) => void; onSave: (name: string) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  if (!title) return null;
  const save = async () => { setBusy(true); try { await onSave(name.trim()); onOpenChange(false); } catch { /* toast */ } finally { setBusy(false); } };
  return (
    <Dialog open onOpenChange={onOpenChange} title={title}
      footer={<><Button variant="secondary" onClick={() => onOpenChange(false)}>Cancelar</Button><Button disabled={!name.trim() || busy} onClick={save}>{confirm}</Button></>}>
      <Field label="Nome" htmlFor="nm"><TextInput id="nm" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && name.trim() && save()} /></Field>
    </Dialog>
  );
}
