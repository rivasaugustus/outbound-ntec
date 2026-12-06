'use client';

import { HuntersView } from "@/frontend/(user-protected)/hunters/_components";
import { SAMPLE_PANEL } from "./GalleryPainel";
import { SAMPLE_EVOLUTION } from "./GalleryEvolucao";

// Hunters (B6d) with the Painel and Evolução sample data (S03 of 26.2).
export function GalleryHunters() {
  return (
    <section aria-label="Hunters" className="flex flex-col gap-3">
      <h2>Hunters</h2>
      <HuntersView p={SAMPLE_PANEL} evolution={SAMPLE_EVOLUTION} />
    </section>
  );
}
