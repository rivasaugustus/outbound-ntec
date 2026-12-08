'use client';

import type { ReactNode } from "react";
import { usePeople } from "../../pessoas/actions/people";

import Link from "next/link";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/app/shell/AppContext";
import { HomeShell } from "./HomeShell";
import { GcHomeView, gcStats } from "./GcHomeView";

export function GcHome({ title, switcher }: { title: string; switcher?: ReactNode }) {
  const { period } = useApp();
  const people = usePeople(period.cycle?.id ?? null);
  const d = people.data;
  return (
    <HomeShell
      title={title} sub="NTec · Quem participa do outbound neste ciclo" switcher={switcher}
      state={people.error ? "error" : !period.cycle ? "noWeek" : !d ? "loading" : "ok"} onRetry={() => people.mutate()}
      stats={d && gcStats(d.members)}
      action={<Button asChild variant="light"><Link href="/pessoas"><UserPlus />Adicionar pessoa</Link></Button>}
    >
      {d && <GcHomeView members={d.members} cycleCode={d.cycle.code} />}
    </HomeShell>
  );
}
