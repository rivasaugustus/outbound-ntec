'use client';

import { useState } from "react";
import toast from "react-hot-toast";

import { createResponse, undoResponse } from "@/frontend/(user-protected)/envios/actions/envios";
import { replyTrack, type StepDef } from "../_utils/contacts";
import type { ResponseKind } from "@/generated/prisma/enums";
import type { ContactDetail } from "../actions/contacts";

import { MessageSquareReply } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toastUndo } from "@/components/app/ui";
import { ResponseDialog } from "@/frontend/(user-protected)/envios/_components/ResponseDialog";

const report = (e: unknown) => toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");

/**
 * "Registrar resposta" from the contact drawer (B4c), for replies that don't come from Envios de hoje:
 * waiting contacts, paused ones and cadences already finished. Same dialog and undo as Envios.
 */
export function ReplyAction({ detail, steps, onChanged }: { detail: ContactDetail; steps: Pick<StepDef, "step" | "label">[]; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  if (!detail.canReply) return null;
  const first = detail.contact.name.trim().split(/\s+/)[0];

  const save = async (kind: ResponseKind, respondedOn: string, originStep: number) => {
    try {
      const r = await createResponse({ approachId: detail.id, kind, respondedOn, originStep });
      onChanged();
      toastUndo(kind === "POSITIVE" ? `Resposta positiva registrada. ${first} foi para Conversas.` : `Resposta negativa registrada. Abordagem de ${first} encerrada.`, async () => {
        try { await undoResponse(r.response.id); onChanged(); toast.success("Resposta desfeita."); } catch (e) { report(e); }
      });
    } catch (e) { report(e); throw e; }
  };

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] text-muted-foreground">O contato respondeu fora da fila de envios?</p>
        <Button variant="secondary" size="sm" onClick={() => setOpen(true)}><MessageSquareReply className="size-4" aria-hidden />Registrar resposta</Button>
      </div>
      {open && (
        <ResponseDialog
          target={{ approachId: detail.id, name: detail.contact.name, role: detail.contact.jobTitle, track: replyTrack(detail, steps) }}
          today={detail.today} onOpenChange={setOpen} onSave={save}
        />
      )}
    </>
  );
}
