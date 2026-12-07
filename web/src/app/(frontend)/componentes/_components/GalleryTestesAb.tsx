'use client';

import { useState } from "react";
import { ExperimentCard, ExperimentDialog } from "@/frontend/(user-protected)/testes-ab/_components";
import type { Experiment, Variant } from "@/frontend/(user-protected)/testes-ab/actions/testes-ab";
import { Button } from "@/components/ui/button";

// Testes A/B (B6e) with sample data: S09–S10, B ahead on the reply rate, 7 ATs (small sample).
const r = (n: number, d: number) => ({ n, d, pct: d ? Math.round((n / d) * 1000) / 10 : null });
const v = (id: string, label: "A" | "B", o: Partial<Variant>): Variant => ({
  id, label, templates: 0, hunters: [], weeksAllocated: 0, sent: 0, replies: 0, positive: 0, ats: 0, replyRate: r(0, 0), positiveRate: r(0, 0), atRate: r(0, 0), ...o,
});
const W = [{ id: "w9", number: 9, startsOn: "2026-12-07", endsOn: "2026-12-11" }, { id: "w10", number: 10, startsOn: "2026-12-14", endsOn: "2026-12-18" }];
export const SAMPLE_EXPERIMENT: Experiment = {
  id: "e1", name: "Abertura com pergunta", description: "Primeira mensagem do LinkedIn abre com uma pergunta", status: "RUNNING", conclusion: null, createdAt: "2026-12-01T12:00:00.000Z",
  cycle: { id: "c", code: "26.2" }, startWeek: { id: "w9", number: 9, startsOn: "2026-12-07" }, endWeek: { id: "w10", number: 10, endsOn: "2026-12-18" },
  phase: "during", weeks: W, smallSample: true,
  variants: [
    v("vA", "A", { hunters: [{ memberId: "ana", name: "Ana Ribeiro" }], weeksAllocated: 2, sent: 120, replies: 14, positive: 6, ats: 3, replyRate: r(14, 120), positiveRate: r(6, 120), atRate: r(3, 120) }),
    v("vB", "B", { templates: 2, hunters: [{ memberId: "bruno", name: "Bruno Lima" }, { memberId: "julia", name: "Júlia Alves" }], weeksAllocated: 3, sent: 110, replies: 19, positive: 8, ats: 4, replyRate: r(19, 110), positiveRate: r(8, 110), atRate: r(4, 110) }),
  ],
};
const HUNTERS = [{ id: "ana", displayName: "Ana Ribeiro" }, { id: "bruno", displayName: "Bruno Lima" }, { id: "julia", displayName: "Júlia Alves" }];

export function GalleryTestesAb() {
  const [open, setOpen] = useState(false);
  const noop = async () => {};
  return (
    <section aria-label="Testes A/B" className="flex flex-col gap-3">
      <h2>Testes A/B</h2>
      <div><Button variant="light" onClick={() => setOpen(true)}>Criar teste</Button></div>
      <ExperimentCard e={SAMPLE_EXPERIMENT} actions={{ onEdit: () => setOpen(true), onDelete: () => {}, onSave: noop }} />
      <ExperimentCard e={{ ...SAMPLE_EXPERIMENT, id: "e2", name: "Assinatura curta (leitura)", status: "FINISHED", conclusion: "B venceu na taxa de resposta.", smallSample: false }} />
      {open && <ExperimentDialog editing={null} weeks={W} hunters={HUNTERS} onClose={() => setOpen(false)} onSave={noop} />}
    </section>
  );
}
