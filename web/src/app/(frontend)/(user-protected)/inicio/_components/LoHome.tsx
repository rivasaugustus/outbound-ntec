'use client';

import type { ReactNode } from "react";
import { useHome } from "../actions/inicio";
import { usePanel } from "../../painel/actions/painel";
import { useEvolution } from "../../evolucao/actions/evolucao";

import Link from "next/link";
import { LayoutDashboard } from "lucide-react";
import { Stat } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/app/shell/AppContext";
import { HomeShell } from "./HomeShell";
import { loNumbers, LoHomeView, type LoHomeData } from "./LoHomeView";

export function LoHome({ title, switcher }: { title: string; switcher?: ReactNode }) {
  const { period } = useApp();
  // same key as /painel (shares the SWR cache)
  const home = useHome(), panel = usePanel({ weekId: period.week?.id, cycleId: period.cycle?.id }), evolution = useEvolution();
  const h = home.data;
  const data: LoHomeData | null = h?.week && h.leadership ? { home: h as LoHomeData["home"], weeks: evolution.data?.weeks ?? [], hunters: panel.data?.hunters ?? (panel.data ? [] : null) } : null;
  const l = data?.home.leadership, n = data && loNumbers(data.home, data.weeks);
  return (
    <HomeShell
      title={title} sub="NTec · A operação do outbound e a semana que vem" switcher={switcher}
      state={home.error ? "error" : !h ? "loading" : !data ? "noWeek" : "ok"} onRetry={() => home.mutate()}
      stats={data && l && n && (
        <>
          <Stat value={data.home.week.atTarget === null ? n.ats : <>{n.ats}<small className="text-base text-muted-foreground"> de {data.home.week.atTarget}</small></>} label="ATs da semana" emphasis="lead" />
          <Stat value={l.companies} label="empresas" />
          <Stat value={n.late} label="toques atrasados" emphasis={n.late ? "alert" : "none"} />
        </>
      )}
      action={<Button asChild variant="light"><Link href="/painel"><LayoutDashboard />Abrir o painel da semana</Link></Button>}
    >
      {data && <LoHomeView data={data} />}
    </HomeShell>
  );
}
