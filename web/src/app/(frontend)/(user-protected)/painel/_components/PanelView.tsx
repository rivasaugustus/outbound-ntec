import type { FullPanel } from "../actions/painel";
import { PaceHero } from "./PaceHero";
import { PanelKpis } from "./PanelKpis";
import { SectorsPanel } from "./SectorsPanel";
import { HunterAtsPanel } from "./HunterAtsPanel";
import { LatePanel, ProspectionPanel } from "./TeamPanels";
import { RatesPanel } from "./RatesPanel";
import { LotPanel } from "./LotPanel";
import { ConversionPanels } from "./ConversionPanels";

/** The whole weekly panel for one week with data (page and gallery share it). */
export function PanelView({ p }: { p: FullPanel }) {
  return (
    <div className="flex flex-col gap-3.5">
      <div className="grid items-stretch gap-3.5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <PaceHero pace={p.pace} closed={!p.current} />
        <PanelKpis p={p} />
      </div>
      <div className="grid gap-3.5 lg:grid-cols-2"><SectorsPanel p={p} /><HunterAtsPanel p={p} /></div>
      <div className="grid gap-3.5 lg:grid-cols-2"><LatePanel p={p} /><ProspectionPanel p={p} /></div>
      <LotPanel p={p} />
      <RatesPanel rates={p.rates} />
      <ConversionPanels conversion={p.conversion} />
    </div>
  );
}
