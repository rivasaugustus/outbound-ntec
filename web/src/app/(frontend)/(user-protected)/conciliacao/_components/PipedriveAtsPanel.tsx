'use client';

import { useState } from "react";
import toast from "react-hot-toast";

import { reprocessCard, runNow, useAtSync, type SyncCard } from "../actions/pipedrive-ats";
import { cardDetail, dealIdFrom, PIPEDRIVE_DEAL_URL, reprocessMessage, since, STATE_LABEL } from "../_utils/pipedrive-ats";

import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, ErrorState, LoadingState, Panel, Table, TableWrap, Td, TextInput, Th, Tr } from "@/components/app/ui";

const report = (e: unknown) => toast.error(e instanceof Error ? e.message : "Não foi possível falar com o Pipedrive.");

// "Pipedrive · ATs" (plan 003, leadership): ATs the platform registers by itself from Pipedrive.
// Whether it is on, the last webhook and run, and every card pending, with an error or registered
// with a warning (sem ficha, hunter or CN without a person), each with "Reprocessar".
export function PipedriveAtsPanel() {
  const sync = useAtSync();
  const [busy, setBusy] = useState<number | "run" | "typed" | null>(null);
  const [typed, setTyped] = useState("");

  const reprocess = async (dealId: number, key: number | "typed" = dealId) => {
    setBusy(key);
    try { toast.success(reprocessMessage(await reprocessCard(dealId))); } catch (e) { report(e); } finally { setBusy(null); }
  };
  const run = async () => {
    setBusy("run");
    try {
      const r = await runNow();
      toast.success(r.enabled ? `${r.processed} cards olhados: ${r.registered} registradas, ${r.pending} pendentes, ${r.errors} com erro${r.remaining ? `; faltam ${r.remaining}` : ""}.` : "Registro automático desligado.");
    } catch (e) { report(e); } finally { setBusy(null); }
  };
  const typedId = dealIdFrom(typed);

  const d = sync.data;
  const status = !d ? null : d.autoSince
    ? `Ligado para cards criados desde ${d.autoSince.split("-").reverse().join("/")}. Último webhook: ${since(d.lastWebhookAt)}. Última conferência: ${d.lastRun ? `${since(d.lastRun.startedAt)}${d.lastRun.error ? ` (falhou: ${d.lastRun.error})` : ""}` : "nunca"}.`
    : "Desligado: falta PIPEDRIVE_AT_AUTO_SINCE na Vercel. As ATs só entram pela skill.";

  return (
    <Panel title="Pipedrive · ATs" description={status ?? "ATs do outbound NTec registradas direto do Pipedrive."}
      actions={
        <Button variant="secondary" size="sm" onClick={run} disabled={busy !== null || !d?.autoSince}>
          <RefreshCw className={busy === "run" ? "animate-spin" : undefined} aria-hidden /> Rodar agora
        </Button>
      }>
      <form className="mb-3.5 flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (typedId) void reprocess(typedId, "typed"); }}>
        <label htmlFor="reprocess-card" className="text-[13px] text-muted-foreground">Reprocessar card</label>
        <TextInput id="reprocess-card" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="nº ou link do card" className="w-56" />
        <Button type="submit" variant="secondary" size="sm" disabled={!typedId || busy !== null}>Reprocessar</Button>
      </form>
      {sync.error ? <ErrorState onRetry={() => sync.mutate()} />
        : !d ? <LoadingState rows={2} />
        : d.cards.length === 0 ? <p className="text-[13px] text-muted-foreground">Nenhum card pendente, com erro ou com aviso nos últimos 30 dias.</p>
        : <CardsTable cards={d.cards} busy={busy} onReprocess={(id) => void reprocess(id)} />}
    </Panel>
  );
}

function CardsTable({ cards, busy, onReprocess }: { cards: SyncCard[]; busy: number | "run" | "typed" | null; onReprocess: (id: number) => void }) {
  return (
    <TableWrap>
      <Table aria-label="Cards do Pipedrive acompanhados">
        <thead>
          <tr><Th>Card</Th><Th>Situação</Th><Th>Motivo e avisos</Th><Th align="right">Tentativas</Th><Th>Última</Th><Th /></tr>
        </thead>
        <tbody>
          {cards.map((c) => (
            <Tr key={c.dealId}>
              <Td>
                <a href={`${PIPEDRIVE_DEAL_URL}${c.dealId}`} target="_blank" rel="noreferrer" className="font-medium">{c.dealId}</a>
                {c.at && <div className="text-xs text-muted-foreground">{c.at.companyNameRaw} · {c.at.prospectNameRaw}</div>}
              </Td>
              <Td><Badge tone={STATE_LABEL[c.state].tone}>{STATE_LABEL[c.state].label}</Badge></Td>
              <Td className="max-w-[420px] text-[13px]">{cardDetail(c)}</Td>
              <Td align="right" className="tabular-nums">{c.attempts}</Td>
              <Td className="whitespace-nowrap text-[13px]">{since(c.lastTriedAt)}</Td>
              <Td align="right">
                <Button variant="ghost" size="sm" onClick={() => onReprocess(c.dealId)} disabled={busy !== null} aria-label={`Reprocessar o card ${c.dealId}`}>
                  {busy === c.dealId ? "…" : "Reprocessar"}
                </Button>
              </Td>
            </Tr>
          ))}
        </tbody>
      </Table>
    </TableWrap>
  );
}
