'use client';

import type { ReactNode } from "react";
import { useHome } from "../actions/inicio";
import { useQueue, type QueueToday } from "../../envios/actions/envios";
import { useDueResumptions } from "../../retomadas/actions/resumptions";
import { useConversations } from "../../conversas/actions/conversations";

import Link from "next/link";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HomeShell } from "./HomeShell";
import { HunterHomeView, hunterStats, type HunterHomeData } from "./HunterHomeView";

export function HunterHome({ title, ingressante, switcher }: { title: string; ingressante: boolean; switcher?: ReactNode }) {
  const home = useHome(), queue = useQueue(null), resumptions = useDueResumptions(), conversations = useConversations();
  const q = queue.data?.mode === "today" ? (queue.data as QueueToday) : null;
  const h = home.data;
  const data: HunterHomeData | null = h?.week ? { home: h as HunterHomeData["home"], ingressante, queue: q, resumptions: resumptions.data?.items ?? [], conversations: conversations.data ?? null } : null;
  const left = q ? q.progress.pending + q.progress.late : 0;
  return (
    <HomeShell
      title={title} sub="NTec · Da conexão no LinkedIn à AT marcada" switcher={switcher}
      state={home.error ? "error" : !h ? "loading" : !data ? "noWeek" : "ok"} onRetry={() => home.mutate()}
      stats={data && hunterStats(data)}
      action={<Button asChild variant="light"><Link href="/envios"><Send />{q && q.progress.done && left ? `Continuar os envios (${left} restantes)` : left ? "Começar os envios de hoje" : "Envios de hoje"}</Link></Button>}
    >
      {data && <HunterHomeView {...data} />}
    </HomeShell>
  );
}
