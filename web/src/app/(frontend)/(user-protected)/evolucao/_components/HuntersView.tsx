'use client';

import { useState } from "react";
import type { Evolution } from "../actions/evolucao";
import { HUNTER_METRIC, hunterRows, wk, type HunterMetric } from "../_utils/evolucao";
import { Card, Panel, Segmented } from "@/components/app/ui";
import { WeekChart } from "@/components/app/charts";
import { Avatar } from "@/components/app/Avatar";

/** One small chart per hunter, all on the same scale (prototype `huntersView`). */
export function HuntersView({ data }: { data: Evolution }) {
  const [metric, setMetric] = useState<HunterMetric>("onTime");
  const cfg = HUNTER_METRIC[metric];
  const { rows, yMax } = hunterRows(data.hunters, metric);
  const labels = data.weeks.map((w) => wk(w.number));
  const partial = data.weeks.at(-1)?.partial ?? false;
  const goal = metric === "companies" ? data.weeks.map((w) => w.companyTarget) : undefined;
  return (
    <Panel
      title={cfg.title}
      description={`Um gráfico por hunter, na mesma escala.${metric === "companies" ? " Só quem tem a meta de empresas." : ""}${partial ? " * semana atual parcial." : ""}`}
      actions={<Segmented label="Métrica" value={metric} onChange={setMetric} options={[{ value: "onTime", label: "% no dia" }, { value: "companies", label: "Empresas" }, { value: "ats", label: "ATs" }]} />}
    >
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {rows.map((h) => {
          const last = h.values.findLast((v) => v !== null);
          return (
            <Card key={h.memberId} className="!pb-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2"><Avatar memberId={h.memberId} name={h.name} /><b className="text-heading">{h.name}</b></span>
                <span className="text-lg font-bold text-heading tabular-nums">{last == null ? "—" : cfg.fmt(last)}</span>
              </div>
              <WeekChart kind="line" labels={labels} values={h.values} goal={goal} yMin={cfg.yMin} yMax={yMax} fmt={cfg.fmt} partialLast={partial}
                label={`${cfg.title}: ${h.name}`} tip={(i) => ({ title: `${labels[i]} · ${h.values[i] == null ? "—" : cfg.fmt(h.values[i]!)}`, detail: cfg.unit })} />
            </Card>
          );
        })}
      </div>
    </Panel>
  );
}
