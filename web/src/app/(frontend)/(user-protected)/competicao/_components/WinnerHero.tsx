import { Trophy } from "lucide-react";
import { fmtScore } from "@/lib/outbound/hunter-score";
import { countsLine, plural, weekName } from "../_utils/competicao";
import type { CompetitionWeek } from "../actions/competicao";

/** Hunter da Semana of the latest week with a winner (prototype hero card). */
export function WinnerHero({ week }: { week: CompetitionWeek }) {
  const w = week.winner!;
  return (
    <section aria-label="Hunter da semana" className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-5 rounded-[24px] border border-heading/60 bg-panel-flat p-5">
      <span className="grid size-14 place-items-center rounded-full bg-ok/15 text-ok"><Trophy className="size-6" aria-hidden /></span>
      <div className="min-w-0">
        <span className="text-[13px] text-muted-foreground">Hunter da semana · {weekName(week)}{week.closed ? " · oficial" : week.partial ? " · parcial" : ""}</span>
        <h2 className="text-[26px] leading-8 text-heading">{w.name}</h2>
        <p className="text-[13px] text-muted-foreground">{countsLine(w)}.{week.pending > 0 && !week.closed ? ` ${plural(week.pending, "AT passada ainda sem resultado", "ATs passadas ainda sem resultado")} na semana.` : ""}</p>
      </div>
      <div className="text-right">
        <b className="block text-[40px] leading-[44px] font-bold text-heading tabular-nums">{fmtScore(w.score)}</b>
        <span className="text-[13px] text-muted-foreground">Nota da semana</span>
      </div>
    </section>
  );
}
