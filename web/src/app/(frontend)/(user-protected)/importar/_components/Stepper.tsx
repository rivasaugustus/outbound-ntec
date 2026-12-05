import { Check, ChevronRight } from "lucide-react";
import { Fragment } from "react";
import { Badge } from "@/components/app/ui";

const STEPS = ["Colar", "Conferir a prévia", "Pronto"];

export function Stepper({ step }: { step: 1 | 2 | 3 }) {
  return (
    <ol className="flex flex-wrap items-center gap-2" aria-label="Etapas">
      {STEPS.map((label, i) => (
        <Fragment key={label}>
          {i > 0 && <li aria-hidden className="text-subtle"><ChevronRight className="size-4" /></li>}
          <li aria-current={step === i + 1 ? "step" : undefined}>
            <Badge tone={step === i + 1 ? "primary" : step > i + 1 ? "neutral" : "outline"}>{step > i + 1 ? <Check className="text-ok" /> : `${i + 1}.`} {label}</Badge>
          </li>
        </Fragment>
      ))}
    </ol>
  );
}
