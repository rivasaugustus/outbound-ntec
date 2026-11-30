import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

// Styled table (prototype .table-wrap + .t). For simple lists; the full DataTable (search,
// sorting, bulk selection, pager) comes with Contatos (B3).

export function TableWrap({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("overflow-x-auto rounded-[20px] border border-panel-border bg-panel-flat", className)} {...props} />;
}

export function Table({ className, ...props }: ComponentProps<"table">) {
  return <table className={cn("w-full border-collapse text-[13.5px]", className)} {...props} />;
}

export function Th({ className, align, ...props }: ComponentProps<"th"> & { align?: "right" }) {
  return (
    <th
      className={cn("sticky top-0 z-[1] border-b border-line bg-panel-flat px-3.5 py-2.5 text-left text-xs font-semibold whitespace-nowrap text-muted-foreground", align === "right" && "text-right", className)}
      {...props}
    />
  );
}

export function Tr({ className, selected, ...props }: ComponentProps<"tr"> & { selected?: boolean }) {
  return <tr className={cn("border-b border-line last:border-0 hover:bg-white/[.025]", selected && "bg-ntec-soft/40 hover:bg-ntec-soft/50", className)} {...props} />;
}

export function Td({ className, align, ...props }: ComponentProps<"td"> & { align?: "right" }) {
  return <td className={cn("px-3.5 py-2.5 align-middle", align === "right" && "text-right tabular-nums", className)} {...props} />;
}
