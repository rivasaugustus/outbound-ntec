import Link from "next/link";
import { peopleSummary, plural, ROLE_LABEL } from "../_utils/inicio";
import type { Person } from "../../pessoas/actions/people";

import { Badge, Avatar, Panel, Stat } from "@/components/app/ui";

// Início of the GC: who participates in the cycle (roles), who is waiting for a role, who hasn't logged in.

export function gcStats(members: Person[]) {
  const s = peopleSummary(members);
  return (
    <>
      <Stat value={s.active} label="pessoas ativas" />
      <Stat value={s.waiting.length} label="aguardando papel" emphasis={s.waiting.length ? "alert" : "none"} />
    </>
  );
}

const PersonRow = ({ p, text }: { p: Person; text: string }) => (
  <Link href="/pessoas" className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-[10px] px-2 py-2 hover:bg-chip">
    <Avatar memberId={p.id} name={p.displayName} />
    <div className="min-w-0"><b className="block text-[13.5px] text-heading">{p.displayName}</b><div className="truncate text-[12.5px] text-muted-foreground">{text}</div></div>
  </Link>
);

export function GcHomeView({ members, cycleCode }: { members: Person[]; cycleCode: string }) {
  const s = peopleSummary(members);
  return (
    <div className="grid items-start gap-[18px] lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div className="flex flex-col gap-3.5">
        <Panel
          title="Aguardando papel" description={`Entraram com o Google e ainda não têm papel no ciclo ${cycleCode}. Enquanto isso, veem “Aguardando acesso”.`}
          actions={s.waiting.length > 0 && <Badge tone="danger">{s.waiting.length} aguardando</Badge>}
        >
          {s.waiting.length ? s.waiting.map((p) => <PersonRow key={p.id} p={p} text={`${p.email} · dê o papel em Pessoas e papéis`} />)
            : <p className="text-[13px] text-muted-foreground">Ninguém aguardando.</p>}
        </Panel>
        <Panel title="Ainda não entraram" description="Cadastradas antes do primeiro login.">
          {s.notLoggedIn.length ? s.notLoggedIn.map((p) => <PersonRow key={p.id} p={p} text={`${p.email} · ${p.roles.map((r) => ROLE_LABEL[r]).join(", ")}`} />)
            : <p className="text-[13px] text-muted-foreground">Todos já entraram.</p>}
        </Panel>
      </div>
      <Panel title={`Papéis no ciclo ${cycleCode}`} description="Uma pessoa pode ter mais de um." actions={<Link href="/pessoas" className="text-[13px] font-semibold text-ntec-text hover:underline">Pessoas e papéis</Link>}>
        <ul className="flex flex-col">
          {s.byRole.map(({ role, people }) => (
            <li key={role} className="grid grid-cols-[110px_minmax(0,1fr)_auto] items-center gap-3 border-b border-line px-1 py-2.5 last:border-0">
              <b className="text-[13.5px] text-heading">{ROLE_LABEL[role]}</b>
              <span className="flex -space-x-1.5" aria-label={people.map((p) => p.displayName).join(", ") || "ninguém"}>{people.slice(0, 8).map((p) => <Avatar key={p.id} memberId={p.id} name={p.displayName} />)}</span>
              <b className="text-heading tabular-nums" aria-label={plural(people.length, "pessoa", "pessoas")}>{people.length}</b>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
