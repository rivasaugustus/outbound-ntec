import { cn } from "@/lib/utils";

// Avatar with initials (prototype `.av`); color picked from the name so it stays stable.
const COLORS = ["#F2C28B", "#9CC7FF", "#8FE0C9", "#D9B8FF", "#F5A3A8", "#C9E08F", "#F0D27A", "#B8C4D6"];

/** Shared with Avatar (B1c), so a photo and its initials fallback take the same space. */
export const AVATAR_SIZE = { md: "size-[26px] border-2 border-raised", lg: "size-[38px]" } as const;

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  const first = parts[0][0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : (parts[0][1] ?? "");
  return (first + last).toUpperCase();
}

function colorOf(name: string): string {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return COLORS[h % COLORS.length];
}

export function Initials({ name, size = "md", className }: { name: string; size?: "md" | "lg"; className?: string }) {
  return (
    <span
      aria-hidden
      style={{ background: colorOf(name) }}
      className={cn(
        "inline-grid shrink-0 place-items-center rounded-full font-bold tracking-[.02em] text-[#141414]",
        AVATAR_SIZE[size],
        size === "lg" ? "text-[13px]" : "text-[10px]",
        className
      )}
    >
      {initialsOf(name)}
    </span>
  );
}
