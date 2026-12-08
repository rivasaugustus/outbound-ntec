import Link from "next/link";
import { Avatar, Panel } from "@/components/app/ui";
import { ROLE_LABELS } from "@/lib/role-labels";
import type { Role } from "@/generated/prisma/enums";
import type { CyclePerson } from "../actions/types";

/** "Quem participa": read-only here; the GC or LO edits roles in Pessoas e papéis. */
export function CyclePeople({ people }: { people: CyclePerson[] }) {
  return (
    <Panel
      title="Quem participa"
      description="Somente leitura aqui. Papéis são editados pelo GC ou pelo LO em Pessoas e papéis."
      actions={<Link href="/pessoas" className="text-[13px] font-semibold text-ntec-text hover:underline">Abrir Pessoas e papéis</Link>}
    >
      {people.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">Ninguém tem papel neste ciclo ainda.</p>
      ) : (
        <div className="flex flex-wrap gap-2.5">
          {people.map((p) => (
            <span key={p.id} className="flex items-center gap-2 rounded-card border border-raised-border bg-raised px-2.5 py-1.5 text-[13px]">
              <Avatar memberId={p.id} name={p.displayName} />
              <b className="text-heading">{p.displayName}</b>
              <span className="text-muted-foreground">{p.roles.map((r) => ROLE_LABELS[r as Role] ?? r).join(" · ")}</span>
            </span>
          ))}
        </div>
      )}
    </Panel>
  );
}
