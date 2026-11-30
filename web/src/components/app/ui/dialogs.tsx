'use client';

import { useState, type ReactNode } from "react";
import * as D from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Modal dialog (.overlay/.dialog) and a confirm dialog, optionally "type the word to confirm".

const overlay = "fixed inset-0 z-50 bg-black/55 backdrop-blur-[6px] data-[state=open]:animate-in data-[state=open]:fade-in-0";

export function Dialog({ open, onOpenChange, title, description, children, footer, wide }: {
  open: boolean; onOpenChange: (open: boolean) => void; title: string; description?: ReactNode;
  children?: ReactNode; footer?: ReactNode; wide?: boolean;
}) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className={overlay} />
        <D.Content
          className={cn(
            "fixed left-1/2 top-1/2 z-50 max-h-[calc(100vh-32px)] -translate-x-1/2 -translate-y-1/2 overflow-auto rounded-[24px] border border-line bg-[#22201D] shadow-pop data-[state=open]:animate-in data-[state=open]:zoom-in-95",
            wide ? "w-[min(780px,calc(100%-32px))]" : "w-[min(540px,calc(100%-32px))]"
          )}
        >
          <div className="flex items-start justify-between gap-3 px-[22px] pt-5">
            <div>
              <D.Title className="text-[19px] font-[650] text-heading">{title}</D.Title>
              {description ? <D.Description className="mt-1 text-[13px] text-muted-foreground">{description}</D.Description> : <D.Description className="sr-only">{title}</D.Description>}
            </div>
            <D.Close asChild><Button variant="outline" size="icon" aria-label="Fechar"><X /></Button></D.Close>
          </div>
          {children && <div className="flex flex-col gap-3.5 px-[22px] py-4">{children}</div>}
          {footer && <div className="flex justify-end gap-2 px-[22px] pt-1.5 pb-5">{footer}</div>}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

/** Confirm a risky action. With `word`, the button stays disabled until it is typed (e.g. closing a cycle). */
export function ConfirmDialog({ open, onOpenChange, title, text, word, confirmLabel = "Confirmar", danger = true, onConfirm }: {
  open: boolean; onOpenChange: (open: boolean) => void; title: string; text: ReactNode; word?: string;
  confirmLabel?: string; danger?: boolean; onConfirm: () => void | Promise<void>;
}) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const ready = !word || typed.trim() === word;
  const close = (o: boolean) => { if (!o) setTyped(""); onOpenChange(o); };
  const confirm = async () => {
    setBusy(true);
    // on failure the dialog stays open; the caller shows the error (toast)
    try { await onConfirm(); close(false); } catch { /* stay open */ } finally { setBusy(false); }
  };
  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={title}
      footer={<>
        <Button variant="secondary" onClick={() => close(false)}>Voltar</Button>
        <Button variant={danger ? "destructive" : "default"} disabled={!ready || busy} onClick={confirm}>{confirmLabel}</Button>
      </>}
    >
      <p className="text-muted-foreground">{text}</p>
      {word && (
        <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold text-fg">
          <span>Digite <b className="font-mono text-heading">{word}</b> para confirmar</span>
          <input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" className="h-9 rounded-control border border-line bg-[#2A2825] px-3 text-sm text-heading outline-none focus:border-ntec-text" />
        </label>
      )}
    </Dialog>
  );
}
