'use client';

import { useMemo, useState } from "react";
import toast from "react-hot-toast";

import { updateContact, useContactDetail, useHunterCompanies, type ContactPatch } from "../actions/contacts";
import { useCadence } from "@/frontend/(user-protected)/cadencia/actions/cadence";
import { usePersonas } from "@/frontend/(user-protected)/personas/actions/personas";
import { timelineEvents } from "../_utils/contacts";
import { errorText, reportClientError } from "@/lib/report-client-error";

import { Drawer, ErrorState, LoadingState } from "@/components/app/ui";
import { ErrorBoundary } from "@/components/app/ErrorBoundary";
import { ContactForm } from "./ContactForm";
import { ApproachTimeline, OtherApproaches } from "./ApproachHistory";
import { ReplyAction } from "./ReplyAction";
import { ResumeAction } from "./ResumeAction";

/**
 * Contact drawer ("ficha do contato"). Fetches its own detail by approach id, so Envios de hoje (B4)
 * can open it too. `onSaved` lets the opener refresh its list.
 */
export function ContactDrawer({ approachId, onClose, onSaved }: { approachId: string | null; onClose: () => void; onSaved?: () => void }) {
  const detail = useContactDetail(approachId);
  const d = detail.data?.id === approachId ? detail.data : undefined;
  const cadence = useCadence();
  const personas = usePersonas();
  const companies = useHunterCompanies(d?.member.id ?? null);
  const [busy, setBusy] = useState(false);

  const steps = useMemo(() => cadence.data?.steps ?? [], [cadence.data]);
  // computed outside the boundary below: a bad history row must not take the page down
  const events = useMemo(() => { try { return d ? timelineEvents(d, steps) : []; } catch (e) { reportClientError(e, "boundary", { where: "contact-drawer:timeline" }); return []; } }, [d, steps]);

  const onSave = async (patch: ContactPatch | null) => {
    if (!approachId) return;
    if (!patch) { onClose(); return; }
    setBusy(true);
    try {
      await detail.mutate(await updateContact(approachId, patch), { revalidate: false });
      onSaved?.();
      toast.success("Contato atualizado.");
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally { setBusy(false); }
  };

  return (
    <Drawer
      open={!!approachId} onOpenChange={(o) => !o && onClose()}
      title={d?.contact.name ?? "Contato"}
      description={d ? `${d.contact.jobTitle || d.contact.headline || "sem cargo"} · ${d.contact.company?.name ?? "sem empresa"}` : undefined}
    >
      {detail.error ? <ErrorState onRetry={() => detail.mutate()} />
        : !d || !personas.data ? <LoadingState rows={2} />
        : <ErrorBoundary where="contact-drawer" resetKey={d} fallback={(e) => <ErrorState title="A ficha deste contato quebrou ao abrir." text={`${errorText(e)}. O erro foi registrado.`} onRetry={() => detail.mutate()} />}>
            <ContactForm
              key={d.id} detail={d} busy={busy} onSave={onSave} onCancel={onClose}
              companies={[...new Map((companies.data ?? []).map((p) => [p.company.id, { id: p.company.id, name: p.company.name }])).values()]}
              personas={personas.data.filter((p) => p.active || p.id === d.contact.persona?.id).map((p) => ({ id: p.id, name: p.label }))}
            />
            <hr className="border-line" />
            <ReplyAction detail={d} steps={steps} onChanged={() => { void detail.mutate(); onSaved?.(); }} />
            <ResumeAction detail={d} onChanged={() => { void detail.mutate(); onSaved?.(); }} />
            <ApproachTimeline events={events} hunter={d.member.displayName} cycle={d.history.cycle.code} />
            {d.otherApproaches.length > 0 && <><hr className="border-line" /><OtherApproaches items={d.otherApproaches} /></>}
          </ErrorBoundary>}
    </Drawer>
  );
}
