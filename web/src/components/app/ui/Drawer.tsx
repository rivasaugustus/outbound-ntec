'use client';

import type { ReactNode } from "react";
import * as D from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Side panel on the right (.drawer), e.g. the contact detail. */
export function Drawer({ open, onOpenChange, title, description, actions, children }: {
  open: boolean; onOpenChange: (open: boolean) => void; title: string; description?: ReactNode;
  actions?: ReactNode; children: ReactNode;
}) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-40 bg-black/45 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <D.Content className="fixed top-2.5 right-2.5 bottom-2.5 z-41 flex w-[min(540px,calc(100%-20px))] flex-col rounded-[24px] border border-line bg-[#22201D] shadow-pop data-[state=open]:animate-in data-[state=open]:slide-in-from-right-8">
          <div className="flex justify-between gap-3 px-[22px] pt-5 pb-3.5">
            <div>
              <D.Title className="text-xl font-[650] text-heading">{title}</D.Title>
              {description ? <D.Description className="mt-1 text-[13px] text-muted-foreground">{description}</D.Description> : <D.Description className="sr-only">{title}</D.Description>}
            </div>
            <div className="flex items-start gap-2">
              {actions}
              <D.Close asChild><Button variant="outline" size="icon" aria-label="Fechar"><X /></Button></D.Close>
            </div>
          </div>
          <div className="flex flex-col gap-[18px] overflow-auto px-[22px] pt-1 pb-7">{children}</div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
