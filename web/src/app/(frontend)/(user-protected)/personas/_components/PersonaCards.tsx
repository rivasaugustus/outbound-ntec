'use client';

import { Button } from "@/components/ui/button";
import { Badge, Card } from "@/components/app/ui";
import { cn } from "@/lib/utils";
import type { Persona } from "../actions/personas";

/** One card per persona; the default one is used when no rule matches. */
export function PersonaCards({ personas, onMakeDefault, onToggle }: {
  personas: Persona[]; onMakeDefault: (p: Persona) => void; onToggle: (p: Persona, active: boolean) => void;
}) {
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      {personas.map((p) => (
        <Card key={p.id} className={cn("flex flex-col gap-2", !p.active && "opacity-60")}>
          <div className="flex items-center justify-between gap-2">
            <h3>{p.label}</h3>
            {p.isDefault && <Badge tone="outline">padrão</Badge>}
          </div>
          <p className="text-[13px] text-muted-foreground">{p.rules.length ? `${p.rules.length} ${p.rules.length === 1 ? "regra" : "regras"}` : "Sem regras"} · <span className="font-mono">{p.code}</span></p>
          <div className="mt-auto flex flex-wrap items-center gap-2">
            {!p.isDefault && p.active && <Button variant="ghost" size="sm" onClick={() => onMakeDefault(p)}>Tornar padrão</Button>}
            {!p.isDefault && (
              <label className="inline-flex cursor-pointer items-center gap-2 text-[13px]">
                <input type="checkbox" role="switch" className="size-4 accent-ntec" checked={p.active} onChange={(e) => onToggle(p, e.target.checked)} />
                {p.active ? "Ativa" : "Inativa"}
              </label>
            )}
          </div>
        </Card>
      ))}
    </div>
  );
}
