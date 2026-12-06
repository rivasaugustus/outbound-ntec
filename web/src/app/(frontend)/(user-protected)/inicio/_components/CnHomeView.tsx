import { agendaCounts, attentionItems, currentOf, plural } from "../_utils/inicio";
import { delta, wk } from "../../evolucao/_utils/evolucao";
import type { HomeData } from "../actions/inicio";
import type { AtItem } from "../../ats/actions/ats";
import type { EvoWeek } from "../../evolucao/actions/evolucao";

import Link from "next/link";
import { CalendarClock, GitMerge, Link2, UserX } from "lucide-react";
import { Badge, Panel, Stat } from "@/components/app/ui";
import { AgendaPanel, type Which } from "./AgendaPanel";
import { Row, Spark, Tile } from "./bits";

// Início of the CN: the AT agenda, not the funnel; what needs them; the trend.

type Leadership = NonNullable<HomeData["leadership"]>;
export type CnHomeData = {
  home: HomeData & { week: NonNullable<HomeData["week"]>; leadership: Leadership };
  agenda: { items: AtItem[]; monday: string } | null; thisWeek: AtItem[]; weeks: EvoWeek[]; now: string;
};
const ICON = { noShow: <UserX />, noCard: <Link2 />, moved: <CalendarClock />, queue: <GitMerge /> };

export function cnStats({ home, thisWeek, now }: CnHomeData) {
  const target = home.week.atTarget, ats = home.team?.ats ?? 0;
  const { noCard, noShows } = agendaCounts(thisWeek, now);
  return (
    <>
      <Stat value={target === null ? ats : <>{ats}<small className="text-base text-muted-foreground"> de {target}</small></>} label="ATs da semana" emphasis="lead" />
      <Stat value={noCard} label="sem card no Pipedrive" />
      <Stat value={noShows} label={noShows === 1 ? "no-show" : "no-shows"} emphasis={noShows ? "alert" : "none"} />
    </>
  );
}

export function CnHomeView({ data, which, onWhich }: { data: CnHomeData; which: Which; onWhich: (w: Which) => void }) {
  const { home, agenda, thisWeek, weeks, now } = data;
  const todo = attentionItems(thisWeek, home.leadership.reconciliation);
  const urgent = todo.filter((t) => t.urgent).length;
  const last8 = weeks.slice(-8);
  const m = agendaCounts(thisWeek, now);
  const cur = currentOf(weeks, home.week.id), ats = cur?.ats ?? home.team?.ats ?? 0;
  return (
    <div className="grid items-start gap-[18px] lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      {agenda ? <AgendaPanel items={agenda.items} monday={agenda.monday} today={home.today} now={now} which={which} onWhich={onWhich} /> : <Panel title="Agenda de ATs"><p className="text-[13px] text-muted-foreground">Carregando…</p></Panel>}
      <div className="flex flex-col gap-3.5">
        <Panel title="Precisa de você" actions={urgent > 0 && <Badge tone="danger">{plural(urgent, "urgente", "urgentes")}</Badge>}>
          {todo.length ? <div className="flex flex-col">{todo.map((t) => <Row key={t.key} href={t.href} icon={ICON[t.icon]} title={t.title} text={t.text} tone={t.urgent ? "danger" : "neutral"} />)}</div>
            : <p className="text-[13px] text-muted-foreground">Nada pendente nesta semana.</p>}
        </Panel>
        <Panel title="Tendência" description={`Últimas ${Math.min(8, weeks.length) || 8} semanas.`} actions={<Link href="/evolucao" className="text-[13px] font-semibold text-ntec-text hover:underline">Evolução</Link>}>
          <div className="flex flex-col gap-2">
            <Tile href="/evolucao" label="ATs marcadas" value={home.week.atTarget === null ? ats : <>{ats}<small> de {home.week.atTarget}</small></>}
              delta={delta(last8.map((w) => w.ats), last8)}>
              <Spark values={last8.map((w) => w.ats)} goal={home.week.atTarget} label={`ATs por semana: ${last8.map((w) => `${wk(w.number)} ${w.ats}`).join(", ")}`} />
            </Tile>
            <Tile href="/ats" label="Realizadas" value={<>{m.done}<small> de {plural(m.past, "já passada", "já passadas")}</small></>}
              delta={m.noShows ? { text: plural(m.noShows, "no-show", "no-shows"), good: false } : null} />
          </div>
        </Panel>
      </div>
    </div>
  );
}
