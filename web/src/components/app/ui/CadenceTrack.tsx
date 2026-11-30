import { cn } from "@/lib/utils";

// One dash per active cadence step (prototype `.track`).
export type TouchState = "sent" | "next" | "late" | "skip" | "pending";

const LABEL: Record<TouchState, string> = { sent: "enviado", next: "próximo", late: "atrasado", skip: "pulado", pending: "pendente" };
const STYLE: Record<TouchState, string> = {
  sent: "bg-[#E8E8EA]",
  next: "bg-ntec-text",
  late: "bg-danger",
  skip: "bg-[repeating-linear-gradient(90deg,rgba(255,255,255,.3)_0_2px,transparent_2px_4px)]",
  pending: "bg-white/[.14]",
};

export function CadenceTrack({ steps, round = 1, large = false }: {
  /** In cadence order; `name` is the step label ("LinkedIn 1"). */
  steps: { name: string; state: TouchState }[];
  /** Round after a resumption (R2, R3…). */
  round?: number;
  large?: boolean;
}) {
  const sent = steps.filter((s) => s.state === "sent").length;
  return (
    <span role="img" aria-label={`Cadência: ${sent} de ${steps.length} toques${round > 1 ? `, rodada ${round}` : ""}`} className="inline-flex items-center gap-1">
      {steps.map((s, i) => (
        <i key={i} title={`${s.name}: ${LABEL[s.state]}`} className={cn("block rounded-[2px]", large ? "h-[5px] w-[30px]" : "h-1 w-5", STYLE[s.state])} />
      ))}
      {round > 1 && <span title={`Rodada ${round}`} className="ml-1 text-[11px] font-bold leading-none text-warn-text">R{round}</span>}
    </span>
  );
}

/** Legend shown under tables that use the track. */
export function CadenceLegend() {
  const items: TouchState[] = ["sent", "next", "late", "skip", "pending"];
  return (
    <p className="flex flex-wrap items-center gap-3 text-xs text-subtle">
      {items.map((s) => (
        <span key={s} className="inline-flex items-center gap-1.5"><i className={cn("block h-1 w-5 rounded-[2px]", STYLE[s])} />{LABEL[s]}</span>
      ))}
      <span>“R2” = rodada depois de uma retomada.</span>
    </p>
  );
}
