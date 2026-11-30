import { notFound } from "next/navigation";

import { ALL_APP_ROUTES } from "@/lib/nav";
import { PageHeader } from "@/components/app/shell/PageHeader";
import { UnderConstruction } from "@/components/app/UnderConstruction";

// Screens in the sidebar that don't have their own page yet. Each slice replaces these with a real
// route folder (a static route wins over this catch-all). Unknown paths → 404.
const SLICE_OF: Record<string, string> = {
  "/ciclos": "B2", "/alocacoes": "B2", "/cadencia": "B2", "/personas": "B2", "/setores": "B2", "/bloqueios": "B2", "/pessoas": "B2",
  "/empresas": "B3", "/importar": "B3", "/contatos": "B3",
  "/envios": "B4", "/retomadas": "B4", "/conversas": "B4",
  "/ats": "B5", "/conciliacao": "B5", "/modelos": "B5",
  "/painel": "B6", "/evolucao": "B6", "/hunters": "B6", "/competicao": "B6", "/testes-ab": "B6",
};

export default async function PendingScreen({ params }: { params: Promise<{ slug: string[] }> }) {
  const path = `/${(await params).slug.join("/")}`;
  if (!ALL_APP_ROUTES.includes(path)) notFound();
  return (
    <>
      <PageHeader />
      <UnderConstruction slice={SLICE_OF[path]} />
    </>
  );
}
