'use client';

import { useState, type ReactNode } from "react";
import { useAgenda, useHome } from "../actions/inicio";
import { useEvolution } from "../../evolucao/actions/evolucao";

import Link from "next/link";
import { CalendarCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HomeShell } from "./HomeShell";
import { CnHomeView, cnStats, type CnHomeData } from "./CnHomeView";
import type { Which } from "./AgendaPanel";

export function CnHome({ title, switcher }: { title: string; switcher?: ReactNode }) {
  const [which, setWhich] = useState<Which>("this");
  const home = useHome(), thisWeek = useAgenda("this"), agenda = useAgenda(which), evolution = useEvolution();
  const h = home.data;
  const data: CnHomeData | null = h?.week && h.leadership ? {
    home: h as CnHomeData["home"],
    agenda: agenda.data ? { items: agenda.data.items, monday: agenda.data.meetingWeek.monday } : null,
    thisWeek: thisWeek.data?.items ?? [], weeks: evolution.data?.weeks ?? [], now: new Date().toISOString(),
  } : null;
  return (
    <HomeShell
      title={title} sub="NTec · As ATs da semana, do registro ao Pipedrive" switcher={switcher}
      state={home.error ? "error" : !h ? "loading" : !data ? "noWeek" : "ok"} onRetry={() => home.mutate()}
      stats={data && cnStats(data)}
      action={<Button asChild variant="light"><Link href="/ats"><CalendarCheck />Ver ATs</Link></Button>}
    >
      {data && <CnHomeView data={data} which={which} onWhich={setWhich} />}
    </HomeShell>
  );
}
