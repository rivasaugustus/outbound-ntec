import { ddmm } from "@/lib/date-only";
import { heroWeek } from "../_utils/competicao";
import type { Competition } from "../actions/competicao";
import { WinnerHero } from "./WinnerHero";
import { CycleRanking } from "./CycleRanking";
import { WeekResults, type WeekActions } from "./WeekResults";
import { ScoringPanel } from "./ScoringPanel";

/** The whole Competição for one cycle with weeks (page and gallery share it). */
export function CompetitionView({ data, onEditWeights, weekActions }: { data: Competition; onEditWeights?: () => void; weekActions?: WeekActions }) {
  const hero = heroWeek(data.weeks);
  return (
    <div className="flex flex-col gap-3.5">
      {hero && <WinnerHero week={hero} />}
      <CycleRanking rows={data.ranking} until={ddmm(data.today)} />
      <WeekResults weeks={data.weeks} config={data.config} lo={weekActions} />
      <ScoringPanel config={data.config} onEdit={onEditWeights} />
    </div>
  );
}
