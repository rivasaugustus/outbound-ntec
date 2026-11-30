import { Ban, CircleAlert, CircleCheck, CircleMinus } from "lucide-react";
import { Badge, type BadgeTone } from "@/components/app/ui";
import { previewCounts } from "../_utils/companies";
import type { PreviewRow, PreviewStatus } from "../actions/companies";

// "ok" rows: neutral chip with a green icon (the ok tone already adds a dot)
const KIND: Record<PreviewStatus, { tone: BadgeTone; Icon: typeof CircleCheck; iconClass?: string }> = {
  new: { tone: "neutral", Icon: CircleCheck, iconClass: "text-ok" },
  free: { tone: "neutral", Icon: CircleCheck, iconClass: "text-ok" },
  similar: { tone: "warn", Icon: CircleAlert },
  mine: { tone: "outline", Icon: CircleMinus },
  blocked: { tone: "danger", Icon: Ban },
};

/** What happens to each pasted name before saving. */
export function PreviewList({ rows, loading }: { rows: PreviewRow[] | undefined; loading: boolean }) {
  if (!rows?.length) return <p className="text-[13px] text-muted-foreground">{loading ? "Conferindo…" : "Digite uma empresa por linha."}</p>;
  const c = previewCounts(rows);
  return (
    <div className="flex flex-col gap-2.5" aria-busy={loading}>
      <div className="flex flex-wrap gap-1.5">
        <Badge tone="ok">{c.toRegister} a cadastrar</Badge><Badge tone="outline">{c.mine} já são suas</Badge><Badge tone="danger">{c.blocked} bloqueadas</Badge>
      </div>
      <div className="flex max-h-[260px] flex-col gap-1.5 overflow-auto">
        {rows.map((r) => {
          const { tone, Icon, iconClass } = KIND[r.status];
          return (
            <div key={r.nameKey} className="flex items-center justify-between gap-2 rounded-control bg-white/[.04] px-2.5 py-2">
              <b className="text-[13px] text-heading">{r.name}</b>
              <Badge tone={tone} title={r.note}><Icon aria-hidden className={iconClass} />{r.note}</Badge>
            </div>
          );
        })}
      </div>
    </div>
  );
}
