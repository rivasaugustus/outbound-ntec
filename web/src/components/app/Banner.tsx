import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const tones = {
  warn: "bg-warn-soft text-warn-text",
  info: "bg-ntec-soft text-[#BFD9FF]",
  danger: "bg-danger-soft text-danger-text",
  neutral: "bg-raised text-fg",
} as const;

/** Inline message strip (prototype `.banner`). */
export function Banner({ tone = "warn", icon, children, action, className }: {
  tone?: keyof typeof tones; icon?: ReactNode; children: ReactNode; action?: ReactNode; className?: string;
}) {
  return (
    <div role={tone === "danger" ? "alert" : undefined} className={cn("flex items-center gap-2.5 rounded-card px-3.5 py-2.5 text-[13px] leading-[18px] [&_svg]:size-[17px] [&_svg]:shrink-0", tones[tone], className)}>
      {icon}
      <span className="flex-1">{children}</span>
      {action}
    </div>
  );
}
