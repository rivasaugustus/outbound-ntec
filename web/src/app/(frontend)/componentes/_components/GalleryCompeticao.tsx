'use client';

import { useState } from "react";
import { CompetitionView, WeightsDialog } from "@/frontend/(user-protected)/competicao/_components";
import type { Competition, WeekRow } from "@/frontend/(user-protected)/competicao/actions/competicao";
import { DEFAULT_HUNTER_SCORE } from "@/lib/outbound/hunter-score";

// Competição (B6d/B6e) with sample data on a Tuesday: S01 closed by the LO with older weights (Ana), S02 past but still open
// (Bruno, one AT pending), S03 just started (no events yet).
const row = (position: number, memberId: string, name: string, o: Partial<WeekRow>): WeekRow => ({
  position, memberId, name, login: null, M: 0, C: 0, R: 0, A: 0, P: 0, noShows: 0, points: 0, rawRate: null, smoothedRate: 0.82, f: 1, score: 0, ...o,
});
const s1 = [row(1, "ana", "Ana Ribeiro", { M: 7, C: 8, R: 6, A: 1, noShows: 2, points: 17.1, rawRate: 0.75, smoothedRate: 0.773, f: 0.943, score: 16.1 }), row(2, "bruno", "Bruno Lima", { M: 2, C: 2, R: 2, points: 4.4, rawRate: 1, smoothedRate: 0.88, f: 1.073, score: 4.7 })];
const s2 = [row(1, "bruno", "Bruno Lima", { M: 4, C: 5, R: 5, A: 2, P: 1, points: 23.1, rawRate: 1, smoothedRate: 0.92, f: 1.122, score: 25.9 }), row(2, "ana", "Ana Ribeiro", { M: 6, C: 6, R: 3, A: 1, noShows: 3, points: 12.5, rawRate: 0.5, smoothedRate: 0.628, f: 0.766, score: 9.6 })];
export const SAMPLE_COMPETITION: Competition = {
  today: "2026-12-22",
  cycle: { id: "c", code: "26.2", name: "Ciclo 26.2", kind: "CYCLE" },
  config: DEFAULT_HUNTER_SCORE,
  weeks: [
    { weekId: "w1", number: 1, monday: "2026-12-07", sunday: "2026-12-13", partial: false, pending: 0, winner: s1[0], ranking: s1, closed: { at: "2026-12-15T13:00:00.000Z", by: "Lia Moura", config: { ...DEFAULT_HUNTER_SCORE, wA: 2.5 } }, closable: false },
    { weekId: "w2", number: 2, monday: "2026-12-14", sunday: "2026-12-20", partial: false, pending: 1, winner: s2[0], ranking: s2, closed: null, closable: true },
    { weekId: "w3", number: 3, monday: "2026-12-21", sunday: "2026-12-27", partial: true, pending: 0, winner: null, ranking: [], closed: null, closable: false },
  ],
  ranking: [
    { position: 1, memberId: "bruno", name: "Bruno Lima", login: null, M: 6, C: 7, R: 7, A: 2, P: 1, noShows: 0, points: 27.5, score: 30.6, weeks: 2, weeksWon: 1 },
    { position: 2, memberId: "ana", name: "Ana Ribeiro", login: null, M: 13, C: 14, R: 9, A: 2, P: 0, noShows: 5, points: 29.6, score: 25.7, weeks: 2, weeksWon: 1 },
  ],
};

export function GalleryCompeticao() {
  const [editing, setEditing] = useState(false);
  return (
    <section aria-label="Competição" className="flex flex-col gap-3">
      <h2>Competição</h2>
      <CompetitionView data={SAMPLE_COMPETITION} onEditWeights={() => setEditing(true)} weekActions={{ onClose: async () => {}, onReopen: async () => {} }} />
      {editing && <WeightsDialog config={SAMPLE_COMPETITION.config} onClose={() => setEditing(false)} onSave={async () => {}} />}
    </section>
  );
}
