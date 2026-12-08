'use client';

import { Fragment, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PanelLeft } from "lucide-react";

import { cn } from "@/lib/utils";
import { sectionForPath } from "@/lib/nav";
import { Mascot } from "@/components/app/Mascot";
import { useApp } from "./AppContext";
import { NAV_ICONS } from "./nav-icons";
import { UserMenu } from "./UserMenu";
import { sectionCount, useNavCounts } from "./useNavCounts";

export const RAIL_COOKIE = "rail_expanded";

/** Left navigation (prototype `.rail`): round icons, or labels when expanded. Grouped by role area. */
export function AppRail({ initialExpanded }: { initialExpanded: boolean }) {
  const { nav } = useApp();
  const pathname = usePathname();
  const [expanded, setExpanded] = useState(initialExpanded);
  const current = sectionForPath(nav, pathname);
  const counts = useNavCounts(nav);

  const toggle = () => {
    const next = !expanded;
    setExpanded(next);
    document.cookie = `${RAIL_COOKIE}=${next ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
  };

  const groups = [0, 1, 2].map((g) => nav.filter((s) => s.group === g)).filter((g) => g.length);

  return (
    <nav
      aria-label="Navegação"
      className={cn(
        "sticky top-0 flex h-screen shrink-0 flex-col gap-2 overflow-y-auto overflow-x-hidden py-4 transition-[width] duration-200",
        expanded ? "w-[232px] items-stretch px-3.5" : "w-[76px] items-center"
      )}
    >
      <div className={cn("mb-1 flex items-center gap-2", expanded ? "justify-between" : "flex-col")}>
        <div className="grid size-[52px] place-items-center" title="Outbound NTec"><Mascot size={46} face /></div>
        <button
          type="button"
          onClick={toggle}
          aria-label={expanded ? "Recolher a navegação" : "Expandir a navegação"}
          title={expanded ? "Recolher a navegação" : "Expandir a navegação"}
          className="grid size-[34px] cursor-pointer place-items-center rounded-full border border-line bg-white/5 text-fg hover:bg-chip"
        >
          <PanelLeft className="size-4" />
        </button>
      </div>

      {groups.map((group, gi) => (
        <Fragment key={gi}>
          {gi > 0 && <span className={cn("my-1 h-px shrink-0 bg-line", expanded ? "mx-1.5" : "w-6")} />}
          {group.map((s) => {
            const Icon = NAV_ICONS[s.icon];
            const active = current?.id === s.id;
            const count = sectionCount(s, counts);
            return (
              <Link
                key={s.id}
                href={s.routes[0].href}
                aria-current={active ? "page" : undefined}
                aria-label={count ? `${s.label} (${count} na fila de conciliação)` : s.label}
                title={expanded ? undefined : s.label}
                className={cn(
                  "relative flex shrink-0 items-center text-fg no-underline transition-colors",
                  expanded
                    ? "h-[38px] gap-2.5 rounded-xl px-3 text-sm font-[550] hover:bg-white/[.07]"
                    : "size-11 justify-center rounded-full bg-[#1D1B19] shadow-[inset_0_0_0_1px_rgba(255,248,235,.06)] hover:bg-[#2A2825]",
                  active && "bg-light-pill text-on-light hover:bg-light-pill"
                )}
              >
                <Icon className="size-[18px] shrink-0" />
                {expanded && <span className="truncate">{s.label}</span>}
                {count > 0 && (
                  <span aria-hidden className={cn("grid min-w-[18px] place-items-center rounded-full bg-warn px-1 text-[11px] font-bold leading-[18px] text-[#1D1B19] tabular-nums",
                    expanded ? "ml-auto" : "absolute -top-1 -right-1")}>{count}</span>
                )}
              </Link>
            );
          })}
        </Fragment>
      ))}

      <div className={cn("mt-auto flex flex-col gap-2.5 pt-3", expanded ? "items-stretch" : "items-center")}>
        <UserMenu expanded={expanded} />
      </div>
    </nav>
  );
}
