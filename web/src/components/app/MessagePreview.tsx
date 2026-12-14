import { renderSegments, type Segment } from "@/lib/outbound/render-template";
import { cn } from "@/lib/utils";

const box = "min-h-[120px] whitespace-pre-wrap rounded-card border border-line bg-[#2A2825] px-3.5 py-3 text-[13.5px] leading-[21px] text-heading";

/** Rendered message: filled variables highlighted, missing ones marked. */
export function MessagePreview({ body, values, className }: { body: string; values: Partial<Record<string, string | null>>; className?: string }) {
  return <SegmentsPreview segments={renderSegments(body, values)} className={className} />;
}

/** Already rendered segments (e.g. `buildMessage(...).segments`, with retired variables already dropped). */
export function SegmentsPreview({ segments, className }: { segments: Segment[]; className?: string }) {
  return (
    <div className={cn(box, className)}>
      {segments.map((s, i) =>
        "text" in s ? <span key={i}>{s.text}</span>
          : s.value ? <span key={i} className="rounded bg-ntec-soft px-0.5 text-[#BFD9FF]">{s.value}</span>
          : <mark key={i} className="rounded bg-danger-soft px-0.5 text-danger-text" title="Sem valor">{s.variable}</mark>
      )}
    </div>
  );
}

/** Raw text with the variables highlighted (no values). */
export function RawTemplate({ body, className }: { body: string; className?: string }) {
  return (
    <div className={cn(box, className)}>
      {renderSegments(body, {}).map((s, i) =>
        "text" in s ? <span key={i}>{s.text}</span> : <mark key={i} className="rounded bg-ntec-soft px-0.5 font-mono text-[12.5px] text-ntec-text">{s.variable}</mark>
      )}
    </div>
  );
}
