'use client';

import { useEffect } from "react";
import { errorText, reportClientError } from "@/lib/report-client-error";

import { RefreshCw, RotateCcw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

// Fallback of every logged-in page (plan 003): the menu stays, the error is reported and shown, so a
// hunter can send it instead of only seeing Next's "This page couldn't load".
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { reportClientError(error, "route"); }, [error]);
  return (
    <div role="alert" className="flex flex-col gap-3 rounded-[18px] bg-danger-soft p-[18px] text-danger-text">
      <div className="flex items-center gap-3">
        <TriangleAlert className="size-5 shrink-0" aria-hidden />
        <b>Esta página quebrou ao carregar.</b>
      </div>
      <p className="text-[13px]">
        O erro já foi registrado. Tente de novo; se continuar, mande este texto para quem mantém a plataforma.
        Nada foi marcado ou perdido por causa deste erro.
      </p>
      <code className="block whitespace-pre-wrap break-all rounded-control bg-black/30 px-3 py-2 font-mono text-[12px]">
        {errorText(error)}{error.digest ? `\ndigest: ${error.digest}` : ""}{`\nem: ${typeof window !== "undefined" ? window.location.pathname : ""}`}
      </code>
      <div className="flex gap-2">
        <Button variant="light" size="sm" onClick={reset}><RotateCcw />Tentar de novo</Button>
        <Button variant="secondary" size="sm" onClick={() => window.location.reload()}><RefreshCw />Recarregar a página</Button>
      </div>
    </div>
  );
}
