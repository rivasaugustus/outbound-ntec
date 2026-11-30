'use client';

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Segmented control (.seg) and pill tabs with counts (.tabs/.tab). Controlled: the page owns the value.

type Option<V extends string> = { value: V; label: ReactNode; count?: number; late?: boolean };

export function Segmented<V extends string>({ options, value, onChange, label }: {
  options: Option<V>[]; value: V; onChange: (v: V) => void; label?: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex w-fit max-w-full gap-0.5 overflow-x-auto rounded-full border border-line bg-[#1D1B19] p-[3px]">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(o.value)}
            className={cn("inline-flex h-[30px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13px] font-semibold", on ? "bg-[#3F3D39] text-heading" : "text-muted-foreground hover:text-heading")}
          >
            {o.label}
            {o.count !== undefined && <Count n={o.count} late={o.late} className="bg-chip text-heading" />}
          </button>
        );
      })}
    </div>
  );
}

export function PillTabs<V extends string>({ options, value, onChange, label }: {
  options: Option<V>[]; value: V; onChange: (v: V) => void; label?: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-0.5 overflow-x-auto">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(o.value)}
            className={cn("inline-flex cursor-pointer items-center gap-[7px] whitespace-nowrap rounded-full px-3 py-[7px] text-[13px] font-semibold", on ? "bg-light-pill text-on-light" : "text-muted-foreground hover:bg-chip hover:text-heading")}
          >
            {o.label}
            {o.count !== undefined && <Count n={o.count} late={o.late} className={on ? "bg-black/[.12] text-on-light" : "bg-chip text-heading"} />}
          </button>
        );
      })}
    </div>
  );
}

function Count({ n, late, className }: { n: number; late?: boolean; className?: string }) {
  return <span className={cn("rounded-full px-1.5 text-[11px] font-bold leading-[17px]", late ? "bg-danger text-white" : className)}>{n}</span>;
}
