import { Copy, X } from "lucide-react";
import { Button } from "@/components/ui/button";

/** The text that goes in [DIA_SUGERIDO]: the chosen slots, or every free slot when none is chosen. */
export function CopyBox({ text, chosen, onCopy, onClear }: { text: string; chosen: number; onCopy: () => void; onClear: () => void }) {
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-3">
        <b className="text-[13.5px] text-heading">{chosen ? `${chosen} ${chosen === 1 ? "horário escolhido" : "horários escolhidos"}` : "Todos os horários livres"}</b>
        {chosen > 0 && <Button variant="ghost" size="sm" onClick={onClear}><X />Limpar escolha</Button>}
      </div>
      <output aria-label="Texto para o dia sugerido" className="block min-h-[44px] rounded-lg bg-well px-3 py-2.5 text-[13.5px] text-fg">
        {text || <span className="text-muted-foreground">Nenhum horário livre.</span>}
      </output>
      <div className="flex items-center gap-3">
        <Button onClick={onCopy} disabled={!text}><Copy />Copiar horários disponíveis</Button>
        <span className="text-xs text-muted-foreground">Cole no campo Dia sugerido em Envios de hoje (ou use “Sugerir da agenda” lá).</span>
      </div>
    </div>
  );
}
