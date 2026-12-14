import type { ClientErrorInput } from "@/backend/schemas";

// Browser errors (plan 003). One structured line in the server log (Vercel › Logs, filter "client_error"),
// so a crash in Envios/Contatos leaves its message and stack behind instead of vanishing.

export type ClientErrorContext = { memberId: string | null; userAgent: string | null };

export function logClientError(input: ClientErrorInput, ctx: ClientErrorContext) {
  const entry = { type: "client_error", at: new Date().toISOString(), ...ctx, ...input };
  console.error(JSON.stringify(entry));
  return { logged: true };
}
