import { currentOf, plural, prepareChecklist, teamRows } from "../_utils/inicio";
import { delta, pct, series, wk } from "../../evolucao/_utils/evolucao";
import type { HomeData } from "../actions/inicio";
import type { EvoWeek } from "../../evolucao/actions/evolucao";
import type { PanelHunter } from "../../painel/actions/painel";

import Link from "next/link";
import { Check, ChartLine } from "lucide-react";
import { Badge, DashBar, Avatar, Panel, Signal } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Row, Spark, Tile } from "./bits";

// Início of the LO: the week in numbers (last 8 weeks), who needs a talk, and preparing next week.

type Leadership = NonNullable<HomeData["leadership"]>;
export type LoHomeData = { home: HomeData & { week: NonNullable<HomeData["week"]>; leadership: Leadership }; weeks: EvoWeek[]; hunters: PanelHunter[] | null };

const br = (v: number | null, d = 1) => (v === null ? "—" : v.toFixed(d).replace(".", ","));

/** ATs and late touches of this week, the same in the header and in the tiles. */
export function loNumbers(home: LoHomeData["home"], weeks: EvoWeek[]) {
  const cur = currentOf(weeks, home.week.id);
  return { cur, ats: cur?.ats ?? home.team?.ats ?? 0, late: cur?.lateOpen ?? home.leadership.lateTouches };
}

function WeekNumbers({ weeks, home }: { weeks: EvoWeek[]; home: LoHomeData["home"] }) {
  const w = weeks.slice(-8), s = series(w);
  const sp = (values: (number | null)[], name: string, goal: number | null = null) => <Spark values={values} goal={goal} label={`${name}: ${values.map((v, i) => `${s.labels[i]} ${v ?? "—"}`).join(", ")}`} />;
  // the tile's number and its line from the same source: Evolução's week when it is this one
  const { ats, late, cur } = loNumbers(home, w);
  const at = home.week.atTarget, ct = home.week.companyTarget;
  return (
    <Panel
      title="Semana em números" description={`${wk(home.week.number)}${home.today <= home.week.endsOn ? " parcial" : ""}. A linha mostra as últimas ${w.length || 8} semanas; o ponto azul é esta.`}
      actions={<Button asChild variant="outline" size="sm"><Link href="/evolucao"><ChartLine />Ver evolução</Link></Button>}
    >
      <div className="grid gap-2.5 md:grid-cols-3">
        <Tile href="/evolucao" label="ATs marcadas" value={at === null ? ats : <>{ats}<small> de {at}</small></>} delta={delta(s.ats, w)}>{sp(s.ats, "ATs", at)}</Tile>
        <Tile href="/evolucao" label="Empresas por hunter" value={ct === null ? br(cur?.companiesPerHunter ?? home.leadership.companiesPerHunter) : <>{br(cur?.companiesPerHunter ?? home.leadership.companiesPerHunter)}<small> de {ct}</small></>} delta={delta(s.companies, w, { digits: 1 })}>{sp(s.companies, "Empresas por hunter", ct)}</Tile>
        <Tile href="/evolucao" label="Toques feitos no dia" value={cur ? pct(cur.onTime, 0) : "—"} delta={delta(s.onTime, w, { unit: " p.p." })}>{sp(s.onTime, "Toques no dia (%)")}</Tile>
        <Tile href="/envios" label="Toques atrasados" value={late} attention={late > 0} delta={delta(s.late, w, { upGood: false })}>{sp(s.late, "Toques atrasados")}</Tile>
        <Tile href="/evolucao" label="Taxa de resposta" value={cur ? pct(cur.replyRate) : "—"} delta={cur ? { text: `${cur.replyRate.n} de ${cur.replyRate.d}`, good: null } : null}>{sp(s.reply, "Taxa de resposta (%)")}</Tile>
        <Tile href="/evolucao" label="ATs que avançaram" value={cur?.advanced ?? "—"} delta={delta(s.advanced, w)}>{sp(s.advanced, "ATs que avançaram")}</Tile>
      </div>
    </Panel>
  );
}

function TeamList({ hunters, companyTarget }: { hunters: PanelHunter[] | null; companyTarget: number | null }) {
  const rows = hunters && teamRows(hunters, companyTarget);
  return (
    <Panel title="Equipe nesta semana" description="Quem precisa de conversa aparece primeiro." actions={<Link href="/hunters" className="text-[13px] font-semibold text-ntec-text hover:underline">Hunters</Link>}>
      {!rows ? <p className="text-[13px] text-muted-foreground">Carregando…</p> : !rows.length ? <p className="text-[13px] text-muted-foreground">Nenhum hunter neste ciclo.</p> : (
        <ul className="flex flex-col">
          {rows.map((h) => (
            <li key={h.memberId} className="grid grid-cols-[auto_minmax(0,1fr)_140px_92px] items-center gap-3 border-b border-line px-1 py-2.5 last:border-0">
              <Avatar memberId={h.memberId} name={h.name} size="lg" />
              <div className="min-w-0">
                <b className="text-[14px] text-heading">{h.name}</b>
                <div className="truncate text-[12.5px] text-muted-foreground">
                  {h.sector ?? "sem setor"}{h.cadenceSector && h.cadenceSector !== h.sector && <> (em cadência: {h.cadenceSector})</>} · {plural(h.ats, "AT", "ATs")} · <span className={cn(h.lateToday > 0 && "text-danger-text")}>{plural(h.lateToday, "atrasado", "atrasados")}</span> · {pct(h.onTime, 0)} no dia
                </div>
              </div>
              {h.prospects && companyTarget !== null ? (
                <div><div className="mb-1 text-[12px] text-muted-foreground">{h.companies} de {companyTarget} empresas</div><DashBar value={Math.min(h.companies, companyTarget)} total={companyTarget} tone={h.companies >= companyTarget ? "on" : h.status === "low" ? "red" : "amber"} /></div>
              ) : <span className="text-[12px] text-subtle">sem meta de empresas</span>}
              <span className="justify-self-end"><Signal kind={h.status} /></span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function Prepare({ home }: { home: LoHomeData["home"] }) {
  const c = prepareChecklist(home.leadership.nextWeek, home.week.number, home.leadership.reconciliation);
  const done = c.items.filter((i) => i.done).length;
  return (
    <Panel title={c.title} description="Antes da Reunião de Outbound." actions={<Badge>{done} de {c.items.length}</Badge>}>
      <div className="flex flex-col">
        {c.items.map((i) => <Row key={i.key} href={i.href} icon={<Check />} tone={i.done ? "ok" : "neutral"} title={<span className={cn(i.done && "text-muted-foreground line-through")}>{i.title}</span>} text={i.text} />)}
      </div>
    </Panel>
  );
}

export function LoHomeView({ data }: { data: LoHomeData }) {
  return (
    <>
      <WeekNumbers weeks={data.weeks} home={data.home} />
      <div className="grid items-start gap-[18px] lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <TeamList hunters={data.hunters} companyTarget={data.home.week.companyTarget} />
        <Prepare home={data.home} />
      </div>
    </>
  );
}
