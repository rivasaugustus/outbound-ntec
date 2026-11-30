import { CircleAlert, CircleCheck, CircleMinus } from "lucide-react";
import { cn } from "@/lib/utils";
import { goalSignal, type GoalSignal } from "@/lib/goal-signal";

// Goal progress (prototype .meter, .dashbar, .signal).

const METER_FILL: Record<GoalSignal | "neutral" | "blue", string> = {
  ok: "bg-ok", near: "bg-warn", low: "bg-danger", neutral: "bg-[#E8E8EA]", blue: "bg-ntec-text",
};

/** Thin bar: value / goal, capped at 100%. `tone: "auto"` colors it by goalSignal. */
export function GoalMeter({ value, goal, tone = "neutral", label }: {
  value: number; goal: number; tone?: GoalSignal | "neutral" | "blue" | "auto"; label?: string;
}) {
  const pct = goal > 0 ? Math.min(100, (value / goal) * 100) : 0;
  const fill = tone === "auto" ? goalSignal(value, goal) : tone;
  return (
    <div role="meter" aria-valuenow={value} aria-valuemin={0} aria-valuemax={goal} aria-label={label ?? `${value} de ${goal}`} className="h-1 overflow-hidden rounded-[2px] bg-white/[.12]">
      <i className={cn("block h-full rounded-[2px]", METER_FILL[fill])} style={{ width: `${pct}%` }} />
    </div>
  );
}

const DASH = { on: "bg-[#E8E8EA]", blue: "bg-ntec-text", red: "bg-danger", amber: "bg-warn" } as const;

/** Segmented bar: one dash per unit (e.g. 8 of 10 companies). */
export function DashBar({ value, total, tone = "on" }: { value: number; total: number; tone?: keyof typeof DASH }) {
  return (
    <div role="img" aria-label={`${value} de ${total}`} className="flex gap-[5px]">
      {Array.from({ length: total }, (_, i) => (
        <i key={i} className={cn("block h-1 flex-1 rounded-[2px]", i < value ? DASH[tone] : "bg-white/[.14]")} />
      ))}
    </div>
  );
}

const SIGNAL = {
  ok: { Icon: CircleCheck, label: "Na meta", cls: "text-ok" },
  near: { Icon: CircleMinus, label: "Perto", cls: "text-warn-text" },
  low: { Icon: CircleAlert, label: "Abaixo", cls: "text-danger-text" },
} as const;

/** "Na meta / Perto / Abaixo" for a hunter's obligation. */
export function Signal({ kind }: { kind: GoalSignal }) {
  const { Icon, label, cls } = SIGNAL[kind];
  return <span className={cn("inline-flex items-center gap-[5px] whitespace-nowrap text-[12.5px] font-semibold", cls)}><Icon className="size-3.5" aria-hidden />{label}</span>;
}
