'use client';

import { useState } from "react";
import { useDebounced } from "@/hooks/useDebounced";
import { useApproachSearch, type Candidate } from "../actions/reconciliation";

import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ApproachStatusBadge, Dialog, TextInput } from "@/components/app/ui";

/** "Escolher outra abordagem": search by contact or company name (2+ letters), pick one to link. */
export function SearchApproachDialog({ open, onOpenChange, onPick, initial }: {
  open: boolean; onOpenChange: (o: boolean) => void; onPick: (c: Candidate) => void; initial: string;
}) {
  const [q, setQ] = useState(initial);
  const term = useDebounced(q, 300);
  const found = useApproachSearch(term);
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Escolher outra abordagem" description="Busque pelo nome do contato ou da empresa.">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle" aria-hidden />
        <TextInput className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome do contato ou empresa" aria-label="Buscar abordagem" autoFocus />
      </div>
      <div className="flex max-h-[320px] flex-col gap-1.5 overflow-auto">
        {term.trim().length < 2 ? <p className="text-[13px] text-muted-foreground">Digite ao menos 2 letras.</p>
          : found.error ? <p className="text-[13px] text-danger-text">Não foi possível buscar.</p>
          : !found.data ? <p className="text-[13px] text-muted-foreground">Buscando…</p>
          : found.data.length === 0 ? <p className="text-[13px] text-muted-foreground">Nenhuma abordagem encontrada.</p>
          : found.data.map((c) => (
            <Button key={c.approachId} variant="secondary" className="h-auto justify-start py-2 text-left" onClick={() => onPick(c)}>
              <span className="min-w-0 flex-1">
                <b>{c.contactName}</b> <span className="text-muted-foreground">· {c.companyName ?? "sem empresa"} · {c.hunter}</span>
              </span>
              <ApproachStatusBadge status={c.status} />
            </Button>
          ))}
      </div>
    </Dialog>
  );
}
