'use client';

import { useEffect, useRef, useState } from "react";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { Avatar } from "@/components/app/Avatar";
import { ROLE_LABELS } from "@/lib/role-labels";
import { useApp } from "./AppContext";

/** Account button at the bottom of the rail: name, roles and "Sair". */
export function UserMenu({ expanded }: { expanded: boolean }) {
  const { me, period } = useApp();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const roles = me.roles.length ? me.roles.map((r) => ROLE_LABELS[r]).join(" · ") : me.isAdmin ? "Admin" : "";

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={`${me.name}: menu da conta`}
        className="flex cursor-pointer items-center gap-2.5 rounded-full text-left"
      >
        <Avatar src={me.image} name={me.name} size="lg" />
        {expanded && (
          <span className="min-w-0 leading-4">
            <b className="block truncate text-[13px] text-heading">{me.name}</b>
            <span className="block truncate text-xs text-subtle">{roles}</span>
          </span>
        )}
      </button>
      {open && (
        <div role="menu" className="absolute bottom-0 left-[calc(100%+12px)] z-50 w-64 rounded-card border border-line bg-panel p-3 shadow-pop">
          <b className="block text-heading">{me.name}</b>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{me.email}</p>
          {roles && <p className="mt-1 text-xs text-subtle">{roles}{period.cycle ? ` no ciclo ${period.cycle.code}` : ""}</p>}
          <LogoutButton className="mt-3 w-full justify-start bg-chip text-heading hover:bg-chip-strong" />
        </div>
      )}
    </div>
  );
}
