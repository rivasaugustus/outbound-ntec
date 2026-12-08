import { messagesText, pctText } from "../_utils/testes-ab";
import type { Variant } from "../actions/testes-ab";
import { Badge, Card, Avatar } from "@/components/app/ui";

/** One variant: its hunters, messages and the three deciding rates (B15). */
export function VariantCard({ v, lead }: { v: Variant; lead: boolean }) {
  const rows = [
    { key: "Resposta", rate: v.replyRate, n: v.replies },
    { key: "Positivas", rate: v.positiveRate, n: v.positive },
    { key: "ATs", rate: v.atRate, n: v.ats },
  ];
  return (
    <Card className={lead ? "border-primary/60" : undefined}>
      <div className="flex flex-col gap-3" role="group" aria-label={`Variante ${v.label}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <b className="text-heading">Variante {v.label}</b>{lead && <Badge tone="primary" className="ml-2">à frente na resposta</Badge>}
            <p className="text-xs text-muted-foreground">{messagesText(v)}</p>
          </div>
          <ul className="flex flex-wrap justify-end gap-1" aria-label={`Hunters da variante ${v.label}`}>
            {v.hunters.length ? v.hunters.map((h) => <li key={h.memberId} title={h.name} className="flex items-center gap-1 text-xs text-muted-foreground"><Avatar memberId={h.memberId} name={h.name} />{h.name.split(" ")[0]}</li>)
              : <li className="text-xs text-subtle">sem hunters</li>}
          </ul>
        </div>
        <dl className="grid grid-cols-3 gap-2">
          {rows.map((r) => (
            <div key={r.key}>
              <dt className="text-xs text-muted-foreground">{r.key}</dt>
              <dd className="text-[22px] leading-7 font-bold text-heading tabular-nums">{pctText(r.rate)}</dd>
              <dd className="text-xs text-muted-foreground tabular-nums">{r.n} de {v.sent} toques</dd>
            </div>
          ))}
        </dl>
      </div>
    </Card>
  );
}
