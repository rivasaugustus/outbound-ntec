'use client';

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarRange } from "lucide-react";

import { cn } from "@/lib/utils";
import { sectionForPath } from "@/lib/nav";
import { useNavCounts } from "./useNavCounts";
import { periodLabel } from "@/lib/period-label";
import { useApp } from "./AppContext";

type Props = {
  /** Defaults to the section label (multi-page sections) or the page label. */
  title?: string;
  /** Defaults to "NTec · <period>". */
  sub?: ReactNode;
  stats?: ReactNode;
  actions?: ReactNode;
};

/** Page top (prototype `.top`): title, subtitle, section tabs, period badge and page actions. */
export function PageHeader({ title, sub, stats, actions }: Props) {
  const { nav, period } = useApp();
  const counts = useNavCounts(nav);
  const pathname = usePathname();
  const section = sectionForPath(nav, pathname);
  const route = section?.routes.find((r) => pathname === r.href || pathname.startsWith(`${r.href}/`));
  const heading = title ?? (section && section.routes.length > 1 ? section.label : route?.label ?? "");
  const label = periodLabel(period);

  return (
    <header className="flex flex-col gap-3">
      <div className="flex items-center gap-3.5">
        <div>
          <h1>{heading}</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">{sub ?? `NTec · ${label}`}</p>
        </div>
        {stats && <div className="ml-auto flex items-end gap-7">{stats}</div>}
      </div>

      {section && section.routes.length > 1 && (
        <div role="tablist" className="inline-flex w-fit gap-1 rounded-full bg-black/25 p-1">
          {section.routes.map((r) => {
            const on = r.href === route?.href;
            return (
              <Link
                key={r.href}
                href={r.href}
                role="tab"
                aria-selected={on}
                className={cn("rounded-full px-3.5 py-1.5 text-[13px] font-semibold", on ? "bg-light-pill text-on-light" : "text-fg hover:bg-white/[.07]")}
              >
                {r.label}{r.count && counts[r.count] ? <span className="ml-1.5 tabular-nums opacity-80">· {counts[r.count]}</span> : null}
              </Link>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <span className="inline-flex h-[30px] items-center gap-1.5 rounded-full bg-chip px-3 text-xs font-[550] text-[#E2E0DC]" title="Ciclo e semana atuais">
          <CalendarRange className="size-3.5" /> {label}
        </span>
        <span className="flex-1" />
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
