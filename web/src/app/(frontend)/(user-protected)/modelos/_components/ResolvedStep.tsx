import { Badge, ChannelBadge, Panel } from "@/components/app/ui";
import { MessagePreview, RawTemplate } from "@/components/app/MessagePreview";
import { ddmmAt } from "@/lib/date-only";
import type { Step, Template } from "@/frontend/(user-protected)/cadencia/actions/cadence";

export type Resolved = { step: Step; template: Template | null; origin: "variant" | "subsector" | "sector" | "persona" | "default" | null };

const ORIGIN = { variant: "variante A/B", subsector: "subsetor", sector: "setor", persona: "persona", default: "padrão" } as const;

/** One step: which text is used for the chosen sector/persona, where it comes from, raw + preview. */
export function ResolvedStep({ item, sample }: { item: Resolved; sample: Record<string, string> }) {
  const { step, template: t, origin } = item;
  const from = origin ? ORIGIN[origin] : null;
  const where = t && (t.sector?.name || t.persona?.label) ? ` · ${[t.sector?.name, t.persona?.label].filter(Boolean).join(" + ")}` : "";
  return (
    <Panel
      title={<span className="flex flex-wrap items-center gap-2">
        <ChannelBadge channel={step.channel} label={step.label} />
        {t && <span className="rounded-md bg-chip px-1.5 py-0.5 font-mono text-[12px] text-fg" title="Código do modelo">{t.code}</span>}
        {from && <Badge tone={origin === "default" ? "outline" : "primary"} title="De onde vem">vem de: {from}{where}</Badge>}
      </span>}
      actions={t && <span className="text-[13px] text-muted-foreground">v{t.version} · salva em {ddmmAt(t.createdAt)}</span>}
    >
      {!t ? <p className="text-[13px] text-warn-text">Este passo ainda não tem texto. O LO cria em Cadência e mensagens.</p> : (
        <div className="grid items-start gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-2"><span className="text-[12.5px] font-semibold text-fg">Texto com variáveis</span><RawTemplate body={t.body} /></div>
          <div className="flex flex-col gap-2"><span className="text-[12.5px] font-semibold text-fg">Prévia</span><MessagePreview body={t.body} values={sample} /></div>
        </div>
      )}
    </Panel>
  );
}
