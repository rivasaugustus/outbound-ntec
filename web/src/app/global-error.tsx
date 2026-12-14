'use client';

import { useEffect } from "react";
import { errorText, reportClientError } from "@/lib/report-client-error";

// Last resort (the root layout itself broke). Plain styles: globals.css may not be loaded here.
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => { reportClientError(error, "global"); }, [error]);
  return (
    <html lang="pt-BR">
      <body style={{ background: "#0a0a0a", color: "#eee", fontFamily: "system-ui, sans-serif", padding: 32 }}>
        <h1 style={{ fontSize: 20 }}>A plataforma não conseguiu carregar.</h1>
        <p style={{ fontSize: 14 }}>O erro foi registrado. Recarregue; se continuar, mande este texto para quem mantém a plataforma.</p>
        <pre style={{ whiteSpace: "pre-wrap", fontSize: 12, background: "#222", padding: 12, borderRadius: 8 }}>
          {errorText(error)}{error.digest ? `\ndigest: ${error.digest}` : ""}
        </pre>
        <button type="button" onClick={() => window.location.reload()} style={{ padding: "8px 14px", borderRadius: 8 }}>Recarregar</button>
      </body>
    </html>
  );
}
