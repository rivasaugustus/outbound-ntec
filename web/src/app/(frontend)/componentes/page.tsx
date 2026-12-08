import { notFound } from "next/navigation";
import { GalleryStatic } from "./_components/GalleryStatic";
import { GalleryInteractive } from "./_components/GalleryInteractive";
import { GalleryCiclos } from "./_components/GalleryCiclos";
import { GalleryProspeccao } from "./_components/GalleryProspeccao";
import { GalleryContatos } from "./_components/GalleryContatos";
import { GalleryEnvios } from "./_components/GalleryEnvios";
import { GalleryRetomadas } from "./_components/GalleryRetomadas";
import { GalleryConversas } from "./_components/GalleryConversas";
import { GalleryAts } from "./_components/GalleryAts";
import { GalleryConciliacao } from "./_components/GalleryConciliacao";
import { GalleryPainel } from "./_components/GalleryPainel";
import { GalleryEvolucao } from "./_components/GalleryEvolucao";
import { GalleryHunters } from "./_components/GalleryHunters";
import { GalleryCompeticao } from "./_components/GalleryCompeticao";
import { GalleryTestesAb } from "./_components/GalleryTestesAb";
import { GalleryCalendario } from "./_components/GalleryCalendario";
import { GalleryInicio } from "./_components/GalleryInicio";
import { GalleryCadencia } from "./_components/GalleryCadencia";
import { GallerySetoresPersonas } from "./_components/GallerySetoresPersonas";
import { GalleryPessoasAlocacoes } from "./_components/GalleryPessoasAlocacoes";
import { GalleryUserMenu } from "./_components/GalleryUserMenu";
import { AvatarProvider } from "@/components/app/Avatar";
import { SAMPLE_AVATARS } from "./_components/sample-avatars";

// Component gallery with sample data, for reviewing B1b visually. Not in production.
export default function ComponentesPage() {
  if (process.env.VERCEL_ENV === "production") notFound();
  return (
    <AvatarProvider urls={SAMPLE_AVATARS}>
      <main className="mx-auto flex max-w-[1240px] flex-col gap-[18px] px-8 py-6">
        <header>
          <h1>Componentes</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">Base do protótipo aprovado, com dados de exemplo. Só fora de produção.</p>
        </header>
        <GalleryInicio />
        <GalleryEnvios />
        <GalleryRetomadas />
        <GalleryConversas />
        <GalleryAts />
        <GalleryCalendario />
        <GalleryConciliacao />
        <GalleryPainel />
        <GalleryEvolucao />
        <GalleryHunters />
        <GalleryCompeticao />
        <GalleryTestesAb />
        <GalleryContatos />
        <GalleryProspeccao />
        <GalleryCadencia />
        <GallerySetoresPersonas />
        <GalleryPessoasAlocacoes />
        <GalleryCiclos />
        <GalleryUserMenu />
        <GalleryStatic />
        <GalleryInteractive />
      </main>
    </AvatarProvider>
  );
}
