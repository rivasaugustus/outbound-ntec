import Link from "next/link";
import { CircleCheck, Send, TriangleAlert, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Banner, Panel } from "@/components/app/ui";
import type { ImportResult } from "../actions/imports";

export function DoneStep({ result, onMore }: { result: ImportResult; onMore: () => void }) {
  const total = result.imported + result.skipped.length;
  return (
    <Panel>
      <div className="flex flex-col items-start gap-3">
        {result.skipped.length > 0 ? (
          <>
            <Banner icon={<TriangleAlert />} className="w-full"><b>{result.imported} de {total} contatos importados.</b> {result.skipped.length} ficaram de fora:</Banner>
            <ul className="list-disc pl-5 text-[13px]">{result.skipped.map((s, i) => <li key={i}>{s.name} · {s.reason}</li>)}</ul>
          </>
        ) : (
          <div className="flex items-center gap-2"><CircleCheck className="size-5 text-ok" /><h2>{result.imported} {result.imported === 1 ? "contato importado" : "contatos importados"}</h2></div>
        )}
        <p className="text-muted-foreground">
          {result.inCadence} {result.inCadence === 1 ? "entra" : "entram"} em LinkedIn 1 hoje.
          {result.withoutCompany > 0 && ` ${result.withoutCompany} ${result.withoutCompany === 1 ? "está" : "estão"} sem empresa: complete os dados em Contatos.`}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button asChild><Link href="/envios"><Send />Ir para Envios de hoje</Link></Button>
          <Button asChild variant="secondary"><Link href="/contatos"><Users />Ver em Contatos</Link></Button>
          <Button variant="ghost" onClick={onMore}>Importar mais</Button>
        </div>
      </div>
    </Panel>
  );
}
