import { Mascot } from "@/components/app/Mascot";

/** Placeholder body for screens whose slice (B2–B6) isn't built yet. */
export function UnderConstruction({ slice }: { slice?: string }) {
  return (
    <section className="panel flex flex-col items-start gap-3 p-8">
      <Mascot size={64} />
      <h2>Esta tela ainda está sendo construída</h2>
      <p className="max-w-[520px] text-[13px] text-muted-foreground">
        O desenho já foi aprovado no protótipo{slice ? ` e entra na etapa ${slice}` : ""}. Enquanto isso, use o app antigo para esta parte.
      </p>
    </section>
  );
}
