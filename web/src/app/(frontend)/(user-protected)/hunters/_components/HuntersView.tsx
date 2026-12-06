'use client';

import { useState } from "react";
import { hunterProfile, hunterRows } from "../_utils/hunters";
import type { Evolution, FullPanel } from "../actions/hunters";
import { HuntersTable } from "./HuntersTable";
import { HunterDrawer } from "./HunterDrawer";

/** The table and the drawer for one week with data (page and gallery share it). */
export function HuntersView({ p, evolution, initialOpen = null }: { p: FullPanel; evolution: Evolution | undefined; initialOpen?: string | null }) {
  const [open, setOpen] = useState<string | null>(initialOpen);
  const rows = hunterRows(p);
  const hunter = rows.find((r) => r.memberId === open) ?? null;
  return (
    <div className="flex flex-col gap-2">
      <HuntersTable rows={rows} onOpen={setOpen} />
      <HunterDrawer hunter={hunter} profile={open ? hunterProfile(evolution, open, p.week.id) : null} onClose={() => setOpen(null)} />
    </div>
  );
}
