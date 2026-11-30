import type { ReactNode } from "react";
import { Mail, MessageCircle, Phone } from "lucide-react";
import { LinkedinIcon } from "./LinkedinIcon";
import type { ApproachStatus, AtStatus, Channel } from "@/generated/prisma/enums";
import { cn } from "@/lib/utils";

// Badges from the approved prototype (.badge, .b-*). Channel badges are neutral chips with a
// colored icon; "ok"/"primary" are chips with a colored dot.

const TONES = {
  neutral: "bg-chip",
  ok: "bg-chip before:size-1.5 before:rounded-full before:bg-ok",
  primary: "bg-chip before:size-1.5 before:rounded-full before:bg-ntec-text",
  warn: "bg-warn-soft text-warn-text",
  danger: "bg-danger-soft text-danger-text",
  outline: "bg-transparent text-muted-foreground shadow-[inset_0_0_0_1px_var(--color-line-strong)]",
  dashed: "border border-dashed border-warn-line bg-transparent text-warn-text",
  light: "bg-light-pill text-on-light",
} as const;
export type BadgeTone = keyof typeof TONES;

export function Badge({ tone = "neutral", dot, children, title, className }: {
  tone?: BadgeTone; dot?: string; children: ReactNode; title?: string; className?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex h-[22px] items-center gap-[5px] whitespace-nowrap rounded-full px-[9px] text-xs font-[550] leading-4 text-[#E2E0DC] before:content-[''] before:empty:hidden [&_svg]:size-3",
        TONES[tone],
        className
      )}
    >
      {dot && <i aria-hidden className="size-1.5 shrink-0 rounded-full" style={{ background: dot }} />}
      {children}
    </span>
  );
}

const CHANNEL = {
  LINKEDIN: { Icon: LinkedinIcon, color: "text-li", label: "LinkedIn" },
  WHATSAPP: { Icon: MessageCircle, color: "text-wa", label: "WhatsApp" },
  CALL: { Icon: Phone, color: "text-call", label: "Ligação" },
  EMAIL: { Icon: Mail, color: "text-fg", label: "E-mail" },
} satisfies Record<Channel, unknown>;

/** Cadence step badge, e.g. "LinkedIn 1" with the channel icon. */
export function ChannelBadge({ channel, label }: { channel: Channel; label?: string }) {
  const { Icon, color, label: name } = CHANNEL[channel];
  return <Badge><Icon className={color} aria-hidden />{label ?? name}</Badge>;
}

const APPROACH: Record<ApproachStatus, { label: string; tone?: BadgeTone; dot?: string }> = {
  WAITING: { label: "Aguardando início", tone: "outline" },
  IN_CADENCE: { label: "Em cadência", dot: "var(--color-li)" },
  CONVERSATION: { label: "Em conversa", dot: "var(--color-ok)" },
  AT_BOOKED: { label: "AT marcada", tone: "primary" },
  DONE: { label: "Concluído" },
  DISCARDED: { label: "Descartado", tone: "danger" },
};
const AT: Record<AtStatus, { label: string; tone?: BadgeTone; dot?: string }> = {
  SCHEDULED: { label: "Marcada", dot: "var(--color-li)" },
  DONE: { label: "Realizada", tone: "ok" },
  NO_SHOW: { label: "No-show", tone: "danger" },
  CANCELED: { label: "Cancelada", dot: "var(--color-subtle)" },
};

export function ApproachStatusBadge({ status }: { status: ApproachStatus }) {
  const s = APPROACH[status];
  return <Badge tone={s.tone} dot={s.dot}>{s.label}</Badge>;
}

export function AtStatusBadge({ status }: { status: AtStatus }) {
  const s = AT[status];
  return <Badge tone={s.tone} dot={s.dot}>{s.label}</Badge>;
}

/** Persona; dashed "sugerida" when it came from the job title and the hunter hasn't confirmed it. */
export function PersonaBadge({ name, confirmed = true }: { name: string; confirmed?: boolean }) {
  return confirmed
    ? <Badge>{name}</Badge>
    : <Badge tone="dashed" title="Sugerida pelo cargo, ainda não confirmada">{name} · sugerida</Badge>;
}

/** Missing-data flag on a contact ("sem cargo", "sem telefone"…). */
export function FlagBadge({ children }: { children: ReactNode }) {
  return <Badge tone="warn">{children}</Badge>;
}
