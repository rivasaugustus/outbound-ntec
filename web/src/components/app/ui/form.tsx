import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

// Form fields (.field, .input, .select, .textarea, .check).

const control = "w-full rounded-control border border-line bg-[#2A2825] px-3 text-sm text-heading transition-colors placeholder:text-subtle hover:border-line-strong focus:border-ntec-text focus:bg-[#302E2A] focus:outline-none aria-invalid:border-danger-line disabled:opacity-50";

export function Field({ label, htmlFor, hint, error, children }: {
  label: ReactNode; htmlFor?: string; hint?: ReactNode; error?: ReactNode; children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-[12.5px] font-semibold text-fg">{label}</label>
      {children}
      {error ? <span className="text-xs text-danger-text">{error}</span> : hint ? <span className="text-xs text-subtle">{hint}</span> : null}
    </div>
  );
}

export function TextInput({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(control, "h-9", className)} {...props} />;
}

export function Select({ className, children, ...props }: ComponentProps<"select">) {
  return (
    <select
      className={cn(control, "h-9 cursor-pointer appearance-none bg-[length:5px_5px] bg-no-repeat pr-[30px] [background-image:linear-gradient(45deg,transparent_50%,var(--color-muted-foreground)_50%),linear-gradient(135deg,var(--color-muted-foreground)_50%,transparent_50%)] [background-position:calc(100%-16px)_16px,calc(100%-11px)_16px] [&_option]:bg-[#22201D]", className)}
      {...props}
    >
      {children}
    </select>
  );
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(control, "resize-y py-2.5 leading-5", className)} {...props} />;
}

export function Checkbox({ label, className, ...props }: ComponentProps<"input"> & { label: ReactNode }) {
  return (
    <label className={cn("inline-flex cursor-pointer items-center gap-2 text-[13.5px]", className)}>
      <input type="checkbox" className="size-4 accent-ntec" {...props} />
      {label}
    </label>
  );
}
