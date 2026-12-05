import { plural, slots } from "../_utils/inicio";

import { Panel } from "@/components/app/ui";
import { cn } from "@/lib/utils";

// "ATs da semana da equipe": one slot per AT of the target. The target is the team's: no ranking here.
export function TeamSlots({ mine, team, target, daysLeft }: { mine: number; team: number; target: number | null; daysLeft: number }) {
  const s = slots(mine, team, target);
  const missing = target === null ? null : Math.max(0, target - team);
  const text = target === null ? "O LO ainda não definiu a meta desta semana. Os números continuam contando."
    : missing === 0 ? <>A equipe <b className="text-heading">bateu a meta</b> da semana. A meta é da equipe: sem ranking aqui.</>
    : <>A equipe está a <b className="text-heading">{plural(missing!, "AT", "ATs")}</b> da meta, com {plural(daysLeft, "dia útil", "dias úteis")} pela frente. A meta é da equipe: sem ranking aqui.</>;
  return (
    <Panel
      title="ATs da semana da equipe" description={text}
      actions={
        <div className="flex flex-wrap gap-3.5 text-[12.5px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full bg-ntec" />Suas ({mine})</span>
          <span className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full bg-ntec-soft" />Equipe ({team - mine})</span>
          {missing !== null && missing > 0 && <span className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full border border-dashed border-line-strong" />Faltam {missing}</span>}
        </div>
      }
    >
      {s.length > 0 && (
        <div role="img" aria-label={`${team} de ${target} ATs, ${mine} suas`} className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.min(s.length, 20)}, minmax(0, 1fr))` }}>
          {s.map((k, i) => (
            <div key={i} title={k === "mine" ? "Sua AT" : k === "team" ? "AT da equipe" : "Vaga livre"}
              className={cn("h-10 rounded-[8px]", k === "mine" && "bg-ntec", k === "team" && "bg-ntec-soft", k === "free" && "border border-dashed border-line-strong bg-well")} />
          ))}
        </div>
      )}
    </Panel>
  );
}
