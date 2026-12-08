'use client';

import { Button } from "@/components/ui/button";
import { EmptyState, Avatar, Table, TableWrap, Td, Th, Tr } from "@/components/app/ui";
import { ddmmAt, ddmmyyyy } from "@/lib/date-only";
import { ShieldCheck } from "lucide-react";
import type { AutoBlock, ManualBlock } from "../actions/blocks";

const Person = ({ p }: { p: { id: string; displayName: string } }) => <span className="flex items-center gap-1.5"><Avatar memberId={p.id} name={p.displayName} />{p.displayName}</span>;

export function ManualBlocksTable({ blocks, onRemove }: { blocks: ManualBlock[]; onRemove: (b: ManualBlock) => void }) {
  if (!blocks.length) return <EmptyState icon={ShieldCheck} title="Nenhum bloqueio manual" text="Use para clientes atuais, cards abertos no Pipedrive ou quem pediu para não ser contatado." />;
  return (
    <TableWrap>
      <Table>
        <thead><tr><Th>Empresa</Th><Th>Motivo</Th><Th>Até quando</Th><Th>Criado por</Th><Th /></tr></thead>
        <tbody>
          {blocks.map((b) => (
            <Tr key={b.id}>
              <Td className="font-semibold text-heading">{b.company.name}</Td>
              <Td>{b.reason}</Td>
              <Td className="tabular-nums">{b.until ? ddmmyyyy(b.until) : <span className="text-muted-foreground">sem prazo</span>}</Td>
              <Td><span className="flex items-center gap-1.5"><Person p={b.createdBy} /><span className="text-muted-foreground">· {ddmmAt(b.createdAt)}</span></span></Td>
              <Td align="right"><Button variant="danger-ghost" size="sm" onClick={() => onRemove(b)}>Remover</Button></Td>
            </Tr>
          ))}
        </tbody>
      </Table>
    </TableWrap>
  );
}

export function AutoBlocksTable({ blocks }: { blocks: AutoBlock[] }) {
  if (!blocks.length) return <p className="text-[13px] text-muted-foreground">Nenhuma empresa trabalhada no período.</p>;
  return (
    <TableWrap>
      <Table>
        <thead><tr><Th>Empresa</Th><Th>Hunter</Th><Th>Última atividade</Th><Th>Libera em</Th></tr></thead>
        <tbody>
          {blocks.map((b) => (
            <Tr key={b.company.id}>
              <Td className="font-semibold text-heading">{b.company.name}</Td>
              <Td><Person p={b.member} /></Td>
              <Td className="tabular-nums">{ddmmAt(b.lastActivityAt)}</Td>
              <Td className="tabular-nums">{ddmmAt(b.freesAt)}</Td>
            </Tr>
          ))}
        </tbody>
      </Table>
    </TableWrap>
  );
}
