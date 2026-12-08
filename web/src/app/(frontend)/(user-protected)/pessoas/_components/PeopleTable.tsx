'use client';

import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Avatar, Table, TableWrap, Td, Th, Tr } from "@/components/app/ui";
import { ROLE_LABELS } from "@/lib/role-labels";
import { isWaiting, lastSeenLabel } from "../_utils/people";
import type { Person } from "../actions/people";

/** People with their roles in the selected cycle. People are deactivated, never deleted (B1). */
export function PeopleTable({ people, cycleCode, onRoles, onToggleActive }: {
  people: Person[]; cycleCode: string; onRoles: (p: Person) => void; onToggleActive: (p: Person) => void;
}) {
  return (
    <TableWrap>
      <Table>
        <thead><tr><Th>Pessoa</Th><Th>Login</Th><Th>Papéis no ciclo {cycleCode}</Th><Th>Situação</Th><Th>Último acesso</Th><Th /></tr></thead>
        <tbody>
          {people.map((p) => (
            <Tr key={p.id} selected={isWaiting(p)} className={p.active ? "" : "opacity-60"}>
              <Td>
                <span className="flex items-center gap-2">
                  <Avatar memberId={p.id} name={p.displayName} />
                  <span><b className="text-heading">{p.displayName}</b><div className="text-xs text-muted-foreground">{p.email}</div></span>
                </span>
              </Td>
              <Td className="font-mono text-[13px]">{p.login ?? <span className="text-subtle">—</span>}</Td>
              <Td>
                <div className="flex flex-wrap gap-1">
                  {p.roles.length
                    ? p.roles.map((r) => <Badge key={r} tone={r === "HUNTER" || r === "INGRESSANTE" ? "neutral" : "primary"}>{ROLE_LABELS[r]}</Badge>)
                    : p.isAdmin ? <Badge tone="outline">admin</Badge> : <Badge tone="warn">sem papel</Badge>}
                </div>
              </Td>
              <Td>{p.active ? <Badge tone="ok">Ativa</Badge> : <Badge tone="outline">Inativa</Badge>}</Td>
              <Td className="text-[13px]">{lastSeenLabel(p)}</Td>
              <Td align="right" className="whitespace-nowrap">
                <Button variant="ghost" size="sm" disabled={!p.active} onClick={() => onRoles(p)}><ShieldCheck />Papéis</Button>
                <Button variant={p.active ? "danger-ghost" : "ghost"} size="sm" onClick={() => onToggleActive(p)}>{p.active ? "Desativar" : "Reativar"}</Button>
              </Td>
            </Tr>
          ))}
        </tbody>
      </Table>
    </TableWrap>
  );
}
