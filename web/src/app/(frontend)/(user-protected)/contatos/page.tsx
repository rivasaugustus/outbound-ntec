'use client';

import { useMemo, useState } from "react";
import toast from "react-hot-toast";

import { useDebounced } from "@/hooks/useDebounced";
import { discardContacts, fetchContactIds, markFirstTouchSent, restoreContacts, SELECT_ALL_CAP, startCadence, useContacts, type ContactItem } from "./actions/contacts";
import { useCadence } from "@/frontend/(user-protected)/cadencia/actions/cadence";
import { useCycle } from "@/frontend/(user-protected)/ciclos/actions/cycles";
import { usePeople } from "@/frontend/(user-protected)/pessoas/actions/people";
import { discardMessage, EMPTY_FILTERS, firstStepMessage, selectAllLabel, selectionLabel, startCadenceMessage, type ContactFilters } from "./_utils/contacts";
import { LEADERSHIP, PROSPECTORS } from "@/lib/auth/access";

import { Users } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { CadenceLegend, ConfirmDialog, EmptyState, ErrorState, LoadingState, Pager, toastUndo } from "@/components/app/ui";
import { PageHeader } from "@/components/app/shell/PageHeader";
import { useApp } from "@/components/app/shell/AppContext";
import { BulkBar, ContactDrawer, ContactFiltersBar, ContactsTable } from "./_components";

const PAGE_SIZE = 50;
const report = (e: unknown) => toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");

// Contatos (B4): a hunter's own approaches; leadership sees everyone's. Never deleted, only discarded.
export default function ContatosPage() {
  const { me, period } = useApp();
  const leader = me.isAdmin || me.roles.some((r) => LEADERSHIP.includes(r));
  // only a hunter marks touches, and only on their own contacts (the leadership view lists everyone's)
  const canMark = !leader && me.roles.some((r) => PROSPECTORS.includes(r));
  const [confirmFirst, setConfirmFirst] = useState(false);
  const [filters, setFilters] = useState<ContactFilters>(EMPTY_FILTERS);
  const q = useDebounced(filters.q);
  const query = useMemo(() => ({ ...filters, q }), [filters, q]);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [all, setAll] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const list = useContacts(query, page, PAGE_SIZE);
  const cadence = useCadence();
  const cycle = useCycle(period.cycle?.id ?? null);
  const people = usePeople(leader ? period.cycle?.id ?? null : null);

  const items = list.data?.items ?? [];
  const total = list.data?.total ?? 0;
  const weeks = (cycle.data?.weeks ?? []).map((w) => ({ id: w.id, number: w.number }));
  const hunters = leader
    ? (people.data?.members ?? []).filter((m) => m.roles.some((r) => PROSPECTORS.includes(r))).map((m) => ({ id: m.id, name: m.displayName }))
    : undefined;

  const clearSelection = () => { setSelected(new Set()); setAll(false); };
  const onFilters = (f: ContactFilters) => { setFilters(f); setPage(1); clearSelection(); };
  const toggle = (id: string) => { setAll(false); setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; }); };
  const togglePage = () => {
    const ids = items.map((r) => r.id);
    const allOn = all || ids.every((id) => selected.has(id));
    setAll(false);
    setSelected((s) => { const n = new Set(s); ids.forEach((id) => (allOn ? n.delete(id) : n.add(id))); return n; });
  };

  const onDiscard = async () => {
    setBusy(true);
    try {
      const ids = all ? await fetchContactIds(query) : [...selected];
      const { discarded, skipped } = await discardContacts(ids.slice(0, SELECT_ALL_CAP));
      clearSelection();
      // the current page can now run past the end: go to the last one
      const fresh = await list.mutate();
      if (fresh) setPage((p) => Math.min(p, Math.max(1, Math.ceil(fresh.total / PAGE_SIZE))));
      if (!discarded.length) { toast.error(discardMessage(0, skipped)); return; }
      toastUndo(discardMessage(discarded.length, skipped), async () => {
        try { await restoreContacts(discarded); await list.mutate(); } catch (e) { report(e); }
      });
    } catch (e) { report(e); } finally { setBusy(false); }
  };

  const onStart = async () => {
    setBusy(true);
    try {
      const ids = all ? await fetchContactIds(query) : [...selected];
      const r = await startCadence(ids.slice(0, SELECT_ALL_CAP));
      clearSelection();
      await list.mutate();
      (r.started ? toast.success : toast.error)(startCadenceMessage(r));
    } catch (e) { report(e); } finally { setBusy(false); }
  };

  const onMarkFirst = async () => {
    try {
      const ids = all ? await fetchContactIds(query) : [...selected];
      const r = await markFirstTouchSent(ids.slice(0, SELECT_ALL_CAP));
      clearSelection();
      await list.mutate();
      (r.marked.length ? toast.success : toast.error)(firstStepMessage(r.marked.length, r.skipped, r.step));
    } catch (e) { report(e); throw e; }
  };

  const count = all ? Math.min(total, SELECT_ALL_CAP) : selected.size;
  const noFilters = JSON.stringify(query) === JSON.stringify(EMPTY_FILTERS);

  return (
    <>
      <PageHeader sub={leader ? "Todos os contatos do ciclo, de todos os hunters." : "Seus contatos e o andamento de cada abordagem. Contatos não são excluídos, só descartados."} />
      <ContactFiltersBar value={filters} onChange={onFilters} weeks={weeks} hunters={hunters} />
      {count > 0 && (
        <BulkBar label={selectionLabel(selected.size, all, total, SELECT_ALL_CAP)} selectAll={!all && total > selected.size ? selectAllLabel(total, SELECT_ALL_CAP) : null} busy={busy}
          onSelectAll={() => setAll(true)} onClear={clearSelection} onDiscard={onDiscard} onStart={onStart} onMarkFirst={canMark ? () => setConfirmFirst(true) : undefined} />
      )}
      {list.error ? <ErrorState onRetry={() => list.mutate()} />
        : !list.data || !cadence.data ? <LoadingState rows={4} />
        : total === 0 ? (
            noFilters && !leader
              ? <EmptyState icon={Users} title="Nenhum contato ainda" text="Importe suas conexões do LinkedIn para começar." action={<Button asChild><Link href="/importar">Importar conexões</Link></Button>} />
              : <EmptyState icon={Users} title="Nenhum contato com estes filtros" text="Mude ou limpe os filtros para ver outros contatos." />
          )
        : <>
            <ContactsTable items={items} steps={cadence.data.steps} leader={leader} selected={selected} allSelected={all}
              onToggle={toggle} onTogglePage={togglePage} onOpen={(r: ContactItem) => setOpenId(r.id)} />
            <Pager page={page} pageSize={PAGE_SIZE} total={total} onPage={(p) => { setPage(p); if (!all) setSelected(new Set()); }} />
            <CadenceLegend />
          </>}
      <ConfirmDialog
        open={confirmFirst} onOpenChange={setConfirmFirst} danger={false} confirmLabel="Marcar como enviado" onConfirm={onMarkFirst}
        title={`Marcar LinkedIn 1 como enviado em ${count} ${count === 1 ? "contato" : "contatos"}?`}
        text="Só os contatos que ainda estão em LinkedIn 1 serão marcados, com a data de hoje. Os próximos toques são calculados a partir de hoje."
      />
      <ContactDrawer approachId={openId} onClose={() => setOpenId(null)} onSaved={() => list.mutate()} />
    </>
  );
}
