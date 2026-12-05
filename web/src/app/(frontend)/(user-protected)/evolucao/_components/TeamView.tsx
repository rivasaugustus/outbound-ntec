import type { EvoWeek, Evolution } from "../actions/evolucao";
import { delta, pct, series, tableRows, targetLine, wk } from "../_utils/evolucao";
import { Panel, Table, TableWrap, Td, Th, Tr } from "@/components/app/ui";
import { WeekChart, type WeekChartProps } from "@/components/app/charts";
import { cn } from "@/lib/utils";

const br = (v: number, d = 0) => v.toFixed(d).replace(".", ",");

function Mini({ title, sub, value, d, chart }: { title: string; sub: string; value: string; d: ReturnType<typeof delta>; chart: Omit<WeekChartProps, "label"> }) {
  return (
    <section className="panel !px-4 !pt-4 !pb-3">
      <div className="mb-1 flex items-start justify-between gap-3">
        <div><h3>{title}</h3><p className="mt-0.5 text-xs text-muted-foreground">{sub}</p></div>
        <div className="text-right">
          <div className="text-xl font-bold text-heading tabular-nums">{value}</div>
          {d && <span className={cn("text-xs", d.good === null ? "text-muted-foreground" : d.good ? "text-ok" : "text-danger-text")}>{d.text}</span>}
        </div>
      </div>
      <WeekChart {...chart} label={`${title} por semana`} />
    </section>
  );
}

/** Team: ATs vs target, then six small charts and the full table (prototype `teamView`). */
export function TeamView({ data }: { data: Evolution & { summary: NonNullable<Evolution["summary"]> } }) {
  const w: EvoWeek[] = data.weeks, s = series(w), L = w.length - 1, last = w[L];
  const base = { labels: s.labels, partialLast: last.partial };
  const tipWeek = (i: number) => `${wk(w[i].number)}${w[i].partial ? " · parcial" : ""}`;
  return (
    <div className="flex flex-col gap-3.5">
      <Panel title={`ATs por semana: ${targetLine(data.summary)}`} description={`Uma AT conta na semana em que foi registrada.${last.partial ? ` * ${wk(last.number)} parcial, até ${data.today.slice(8, 10)}/${data.today.slice(5, 7)}.` : ""}`}>
        <WeekChart {...base} kind="col" tall values={s.ats} goal={s.atGoal} fmt={String} label={`ATs por semana: ${s.ats.join(", ")}`}
          tip={(i) => ({ title: `${tipWeek(i)} · ${w[i].ats} ATs`, detail: w[i].atTarget === null ? "sem meta" : `meta ${w[i].atTarget}${w[i].targetMet ? " · meta batida" : ""}` })} />
      </Panel>
      <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
        <Mini title="Empresas por hunter" sub="Média de quem tem a meta vs. meta N" value={last.companiesPerHunter === null ? "—" : br(last.companiesPerHunter, 1)} d={delta(s.companies, w, { digits: 1 })}
          chart={{ ...base, kind: "line", values: s.companies, goal: s.companyGoal, fmt: (v) => br(v, 1), tip: (i) => ({ title: `${tipWeek(i)} · ${w[i].companiesPerHunter === null ? "—" : br(w[i].companiesPerHunter!, 1)} empresas`, detail: w[i].companyTarget === null ? undefined : `meta ${w[i].companyTarget} por hunter` }) }} />
        <Mini title="Toques feitos no dia" sub="% dos toques enviados na data prevista" value={pct(last.onTime, 0)} d={delta(s.onTime, w, { unit: " p.p." })}
          chart={{ ...base, kind: "line", values: s.onTime, yMin: 0, yMax: 100, fmt: (v) => `${br(v)}%`, tickFmt: (v) => `${v}%`, tip: (i) => ({ title: `${tipWeek(i)} · ${pct(w[i].onTime, 0)}`, detail: `${w[i].touches} toques` }) }} />
        <Mini title="Toques atrasados" sub="Em aberto no fim da semana" value={String(last.lateOpen)} d={delta(s.late, w, { upGood: false })}
          chart={{ ...base, kind: "line", values: s.late, fmt: String, tip: (i) => ({ title: `${tipWeek(i)} · ${w[i].lateOpen} atrasados`, detail: "no fim da semana" }) }} />
        <Mini title="Taxa de resposta" sub="Respostas sobre toques enviados" value={pct(last.replyRate)} d={delta(s.reply, w, { unit: " p.p.", digits: 1 })}
          chart={{ ...base, kind: "line", values: s.reply, fmt: (v) => `${br(v, 1)}%`, tickFmt: (v) => `${br(v)}%`, tip: (i) => ({ title: `${tipWeek(i)} · ${pct(w[i].replyRate)}`, detail: `${w[i].replyRate.n} de ${w[i].replyRate.d} toques` }) }} />
        <Mini title="Positiva → AT" sub="ATs sobre respostas positivas" value={pct(last.positiveToAt)} d={delta(s.posToAt, w, { unit: " p.p.", digits: 1 })}
          chart={{ ...base, kind: "line", values: s.posToAt, yMin: 0, yMax: 100, fmt: (v) => `${br(v)}%`, tickFmt: (v) => `${v}%`, tip: (i) => ({ title: `${tipWeek(i)} · ${pct(w[i].positiveToAt)}`, detail: `${w[i].positiveToAt.n} ATs de ${w[i].positiveToAt.d} positivas` }) }} />
        <Mini title="ATs que avançaram" sub="Aprofundamento ou Proposta no Pipedrive" value={String(last.advanced)} d={delta(s.advanced, w)}
          chart={{ ...base, kind: "col", values: s.advanced, fmt: String, tip: (i) => ({ title: `${tipWeek(i)} · ${w[i].advanced} avançaram`, detail: `de ${w[i].ats} ATs da semana` }) }} />
      </div>
      <details className="panel">
        <summary className="flex cursor-pointer list-none items-center justify-between"><b className="text-heading">Ver tabela</b><span className="text-[13px] text-muted-foreground">Todos os números por semana</span></summary>
        <TableWrap className="mt-3">
          <Table aria-label="Evolução por semana">
            <thead><tr><Th>Métrica</Th>{w.map((x) => <Th key={x.weekId} align="right">{wk(x.number)}{x.partial ? "*" : ""}</Th>)}</tr></thead>
            <tbody>{tableRows(w).map((r) => <Tr key={r.label}><Td className="font-semibold text-heading">{r.label}</Td>{r.cells.map((c, i) => <Td key={i} align="right" className="whitespace-nowrap tabular-nums">{c}</Td>)}</Tr>)}</tbody>
          </Table>
        </TableWrap>
      </details>
    </div>
  );
}
