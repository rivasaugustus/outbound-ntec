import type { HunterScoreConfig } from "@/lib/outbound/hunter-score";
import { FORMULA, weightItems } from "../_utils/competicao";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/app/ui";

/** "Como a pontuação é calculada": the constants in use; the LO gets "Editar pesos". */
export function ScoringPanel({ config, onEdit }: { config: HunterScoreConfig; onEdit?: () => void }) {
  return (
    <Panel title="Como a pontuação é calculada" description={FORMULA}
      actions={onEdit && <Button variant="secondary" size="sm" onClick={onEdit}><SlidersHorizontal />Editar pesos</Button>}>
      <dl className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        {weightItems(config).map((w) => (
          <div key={w.key} className="rounded-xl bg-white/[.04] px-3 py-2.5">
            <dt className="sr-only">{w.label}</dt>
            <dd className="text-[22px] leading-7 font-bold text-heading tabular-nums">{w.value}</dd>
            <dd className="text-[12.5px] text-muted-foreground">{w.label}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}
