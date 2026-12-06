'use client';

import { HuntersView } from "@/frontend/(user-protected)/hunters/_components";
import type { Evolution } from "@/frontend/(user-protected)/hunters/actions/hunters";
import { SAMPLE_PANEL } from "./GalleryPainel";
import { SAMPLE_EVOLUTION } from "./GalleryEvolucao";

// Hunters (B6d) on the Painel sample (S03 of 26.2, partial). The Evolução series runs S01–S03 and
// its S03 matches the panel rows (same definitions in both APIs), so the drawer agrees with the table.
const [w1, w2, w3] = SAMPLE_EVOLUTION.weeks;
export const SAMPLE_HUNTERS_EVOLUTION: Evolution = {
  ...SAMPLE_EVOLUTION,
  weeks: [w1, w2, { ...w3, partial: true, targetMet: null }],
  hunters: [
    { memberId: "ana", name: "Ana Ribeiro", login: null, prospects: true, ats: [2, 3, 3], companies: [10, 10, 10], onTime: [95, 92, 90] },
    { memberId: "bruno", name: "Bruno Lima", login: null, prospects: true, ats: [1, 2, 2], companies: [8, 9, 7], onTime: [88, 80, 72.5] },
    { memberId: "diego", name: "Diego Souza", login: null, prospects: true, ats: [0, 1, 0], companies: [6, 5, 4], onTime: [90, 85, 90] },
    { memberId: "julia", name: "Júlia Alves", login: null, prospects: false, ats: [0, 1, 0], companies: [0, 0, 0], onTime: [null, 90, 90] },
  ],
};

export function GalleryHunters() {
  return (
    <section aria-label="Hunters" className="flex flex-col gap-3">
      <h2>Hunters</h2>
      <HuntersView p={SAMPLE_PANEL} evolution={SAMPLE_HUNTERS_EVOLUTION} />
    </section>
  );
}
