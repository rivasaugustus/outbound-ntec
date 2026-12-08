'use client';

import { useState } from "react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { Checkbox, ConfirmDialog, Dialog, Drawer, Field, Panel, PillTabs, Segmented, Select, TextInput, Textarea, toastUndo } from "@/components/app/ui";

export function GalleryInteractive() {
  const [seg, setSeg] = useState<"equipe" | "hunters">("equipe");
  const [tab, setTab] = useState<"li1" | "wa1" | "ret">("li1");
  const [dialog, setDialog] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [drawer, setDrawer] = useState(false);

  return (
    <>
      <Panel title="Abas">
        <div className="flex flex-col gap-3">
          <Segmented label="Escopo" value={seg} onChange={setSeg} options={[{ value: "equipe", label: "Equipe" }, { value: "hunters", label: "Por hunter" }]} />
          <PillTabs label="Passos" value={tab} onChange={setTab} options={[
            { value: "li1", label: "LinkedIn 1", count: 9 }, { value: "wa1", label: "WhatsApp 1", count: 4, late: true }, { value: "ret", label: "Retomadas", count: 2 },
          ]} />
        </div>
      </Panel>

      <Panel title="Formulário">
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Nome" htmlFor="g-n" hint="Como aparece nas mensagens."><TextInput id="g-n" placeholder="Ana Ribeiro" /></Field>
          <Field label="E-mail" htmlFor="g-e" error="Use um e-mail @polijunior.com.br."><TextInput id="g-e" defaultValue="ana@gmail.com" aria-invalid /></Field>
          <Field label="Setor" htmlFor="g-s"><Select id="g-s"><option>Saúde</option><option>Varejo</option></Select></Field>
          <Field label="WhatsApp"><Checkbox label="Sem WhatsApp (pula os toques de WhatsApp)" /></Field>
          <div className="md:col-span-2"><Field label="Observação" htmlFor="g-t"><Textarea id="g-t" rows={3} /></Field></div>
        </div>
      </Panel>

      <Panel title="Diálogos, gaveta e avisos">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setDialog(true)}>Abrir diálogo</Button>
          <Button variant="danger-ghost" onClick={() => setConfirm(true)}>Encerrar ciclo</Button>
          <Button variant="secondary" onClick={() => setDrawer(true)}>Abrir ficha do contato</Button>
          <Button variant="secondary" onClick={() => toast.success("Alocação salva.")}>Toast</Button>
          <Button variant="secondary" onClick={() => toast.error("Não foi possível salvar.")}>Toast de erro</Button>
          <Button variant="secondary" onClick={() => toastUndo("3 contatos descartados.", () => toast("Desfeito."))}>Toast com desfazer</Button>
        </div>
      </Panel>

      <Dialog open={dialog} onOpenChange={setDialog} title="Retomar depois" description="Ana sai da fila e volta em Retomadas na data escolhida."
        footer={<><Button variant="secondary" onClick={() => setDialog(false)}>Cancelar</Button><Button onClick={() => setDialog(false)}>Salvar</Button></>}>
        <Field label="Retomar em" htmlFor="g-d"><TextInput id="g-d" type="date" /></Field>
      </Dialog>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Encerrar o ciclo 26.2?" word="26.2" confirmLabel="Encerrar ciclo"
        text="O placar oficial é congelado com os números de agora e as metas param de contar. Não dá para desfazer."
        onConfirm={() => { toast.success("Ciclo 26.2 encerrado."); }} />
      <Drawer open={drawer} onOpenChange={setDrawer} title="Marina Coelho" description="Diretora de Operações · Hospital Santa Aurora">
        <p className="text-[13px] text-muted-foreground">Conteúdo da ficha do contato (B3).</p>
      </Drawer>
    </>
  );
}
