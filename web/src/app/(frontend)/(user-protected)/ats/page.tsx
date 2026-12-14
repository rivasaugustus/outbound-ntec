'use client';

import { useState } from "react";

import { useAt, useAts } from "./actions/ats";
import { periodTitle, stripOf } from "./_utils/ats";
import { LEADERSHIP } from "@/lib/auth/access";

import { CalendarCheck } from "lucide-react";
import { EmptyState, ErrorState, KpiStrip, LoadingState, Segmented } from "@/components/app/ui";
import { PageHeader } from "@/components/app/shell/PageHeader";
import { useApp } from "@/components/app/shell/AppContext";
import { AtDrawer, AtsTable } from "./_components";

const SKILL_HINT = "As ATs chegam pelos cards de outbound do Pipedrive: a skill criar-card cria o card e a plataforma importa a AT em até 15 min.";

// ATs (B5a, prototype 5.8): the week's or the cycle's ATs with the numbers strip; hunters see their
// own. No "Registrar AT" (user decision 2026-12-05): ATs come only from the Pipedrive cards (imported every 15 min).
export default function AtsPage() {
  const { me, period: shell } = useApp();
  const leader = me.isAdmin || me.roles.some((r) => LEADERSHIP.includes(r));
  const [period, setPeriod] = useState<"week" | "cycle">("week");
  const [openId, setOpenId] = useState<string | null>(null);
  const list = useAts(period, { cycleId: shell.cycle?.id, weekId: shell.week?.id });
  const detail = useAt(openId);
  const items = list.data?.items ?? [];

  return (
    <>
      <PageHeader
        sub={`${leader ? "ATs do ciclo" : "Suas ATs"}. Depois que a AT é marcada, o Pipedrive passa a ser a fonte da verdade.`}
        actions={<Segmented label="Período" value={period} onChange={setPeriod} options={[{ value: "week", label: "Semana" }, { value: "cycle", label: "Ciclo" }]} />}
      />
      {list.error ? <ErrorState onRetry={() => list.mutate()} />
        : !list.data ? <LoadingState rows={4} />
        : (
          <div className="flex flex-col gap-3.5">
            {list.data.period?.kind !== "week" && <p className="text-[13px] text-muted-foreground">{periodTitle(list.data.period)} inteiro</p>}
            <KpiStrip items={stripOf(list.data.counts)} />
            {items.length === 0
              ? <EmptyState icon={CalendarCheck} title={period === "week" ? "Nenhuma AT nesta semana" : "Nenhuma AT neste ciclo"} text={SKILL_HINT} />
              : <AtsTable items={items} showHunter={leader} onOpen={(a) => setOpenId(a.id)} />}
            <p className="text-xs text-subtle">
              A AT conta na semana em que foi registrada; remarcar não conta de novo. Cancelada e no-show continuam contando, mas valem menos na pontuação. {items.length > 0 && SKILL_HINT}
            </p>
          </div>
        )}
      {openId && <AtDrawer at={detail.data} error={detail.error} onRetry={() => detail.mutate()} onClose={() => setOpenId(null)} leader={leader} />}
    </>
  );
}
