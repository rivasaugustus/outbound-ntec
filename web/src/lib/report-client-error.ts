// Sends a browser error to /api/client-errors (plan 003). Never throws; the same message is sent
// at most once a minute, so a render loop doesn't flood the log.

export type ErrorSource = "boundary" | "route" | "global" | "window" | "promise";

const sentAt = new Map<string, number>();
const cut = (s: string | undefined, n: number) => (s && s.length > n ? s.slice(0, n) : s);

export function reportClientError(error: unknown, source: ErrorSource, extra: { where?: string; componentStack?: string | null } = {}) {
  try {
    if (typeof window === "undefined") return;
    const e = error instanceof Error ? error : new Error(typeof error === "string" ? error : JSON.stringify(error));
    const key = `${source}:${extra.where ?? ""}:${e.message}`;
    const last = sentAt.get(key);
    if (last && Date.now() - last < 60_000) return;
    sentAt.set(key, Date.now());
    const body = {
      source, where: cut(extra.where, 100), name: cut(e.name, 200), message: cut(e.message || "(sem mensagem)", 2000) as string,
      stack: cut(e.stack, 8000), componentStack: cut(extra.componentStack ?? undefined, 4000),
      digest: cut((e as Error & { digest?: string }).digest, 200), url: cut(window.location.href, 1000) as string,
      build: cut(process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA?.slice(0, 7), 100),
    };
    void fetch("/api/client-errors", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => {});
  } catch { /* reporting must never break the page */ }
}

/** Message to show on screen. */
export const errorText = (error: unknown) => (error instanceof Error ? `${error.name}: ${error.message}` : String(error));
