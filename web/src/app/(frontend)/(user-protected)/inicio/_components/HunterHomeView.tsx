import type { HomeData } from "../actions/inicio";
import type { QueueToday } from "../../envios/actions/envios";
import type { DueResumption } from "../../retomadas/actions/resumptions";
import type { ConversationList } from "../../conversas/actions/conversations";

import Link from "next/link";
import { CircleCheck, Info, TriangleAlert } from "lucide-react";
import { Banner, EmptyState, Panel, Stat } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { TeamSlots } from "./TeamSlots";
import { MyWeekBoard } from "./MyWeekBoard";

// Início of the hunter / ingressante (prototype 5.1): the team's AT target first, then "what do I do today".

export type HunterHomeData = {
  home: HomeData & { week: NonNullable<HomeData["week"]> };
  ingressante: boolean;
  queue: QueueToday | null; resumptions: DueResumption[]; conversations: ConversationList | null;
};

export function hunterStats({ home, queue }: HunterHomeData) {
  const me = home.me;
  const target = home.week.atTarget, team = home.team?.ats ?? 0;
  return (
    <>
      <Stat value={target === null ? team : <>{team}<small className="text-base text-muted-foreground"> de {target}</small></>} label="ATs da equipe" emphasis="lead" />
      {me && me.companyTarget !== null && <Stat value={<>{me.companies}<small className="text-base text-muted-foreground"> de {me.companyTarget}</small></>} label="suas empresas" />}
      {queue && <Stat value={queue.progress.late} label="atrasados" emphasis={queue.progress.late > 0 ? "alert" : "none"} />}
    </>
  );
}

export function HunterHomeView({ home, ingressante, queue, resumptions, conversations }: HunterHomeData) {
  const me = home.me ?? null;
  const late = queue?.items.filter((q) => q.late) ?? [];
  const today = queue?.items.filter((q) => !q.late) ?? [];
  const followUps = conversations?.items.filter((c) => c.nextFollowUp && !c.nextFollowUp.doneAt) ?? [];
  const booked = conversations?.booked ?? [];
  const nothing = !late.length && !today.length && !resumptions.length && !followUps.length && !booked.length;
  return (
    <>
      {me && me.sector === null && (
        <Banner icon={<TriangleAlert />}><b>Você ainda não foi alocado num setor nesta semana.</b> Fale com o LO. Enquanto isso, continue a cadência dos contatos que já tem.</Banner>
      )}
      {ingressante && me?.companyTarget === null && (
        <Banner tone="info" icon={<Info />}>Você entrou pelo Hackathon. Agora continua a cadência dos seus contatos; a meta de empresas da semana não vale para ingressantes.</Banner>
      )}
      <TeamSlots mine={me?.ats ?? 0} team={home.team?.ats ?? 0} target={home.week.atTarget} daysLeft={home.week.businessDaysLeft} />
      {me && (
        <Panel
          title="Minha semana"
          description={<>O card sai da coluna quando você faz a ação dele.{me.sector && <> Alocado em <b className="text-heading">{me.sector}</b>.</>}{me.cadenceSector && me.cadenceSector !== me.sector && <> Seus contatos em cadência são de <b className="text-heading">{me.cadenceSector}</b>.</>}</>}
          actions={queue && (
            <div className="flex gap-6">
              <Stat value={<>{queue.progress.done}<small className="text-base text-muted-foreground"> de {queue.progress.total}</small></>} label="toques hoje" />
              <Stat value={resumptions.length + followUps.length} label="para retomar ou seguir" />
            </div>
          )}
        >
          {nothing
            ? <EmptyState icon={CircleCheck} title="Nenhum envio previsto hoje" text="Importe conexões para começar novas cadências." action={<Button asChild variant="light"><Link href="/importar">Importar conexões</Link></Button>} />
            : <MyWeekBoard late={late} today={today} resumptions={resumptions} followUps={followUps} booked={booked} />}
        </Panel>
      )}
    </>
  );
}
