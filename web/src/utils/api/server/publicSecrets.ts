import { timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";

// Secrets of the public routes (skill, Pipedrive webhook, cron), ported from the old app
// (siteProspec-o src/lib/segredos.server.ts). Tells "this deploy doesn't have the variable" (503,
// says which one) apart from "the request sent the wrong secret" (401), so setup isn't trial and error.

export type SecretCheck = "ok" | "not_configured" | "denied";

const same = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};
const env = (name: string) => (process.env[name] ?? "").trim();

/** `Authorization: Bearer <value of env>`. */
export function checkBearer(request: Request, name: string): SecretCheck {
  const secret = env(name);
  if (!secret) return "not_configured";
  const m = /^Bearer\s+(.+)$/i.exec((request.headers.get("authorization") ?? "").trim());
  return m && same(m[1].trim(), secret) ? "ok" : "denied";
}

/** `?token=<value of env>` (Google Sheets IMPORTDATA can't send headers). */
export function checkQueryToken(request: Request, name: string): SecretCheck {
  const secret = env(name);
  if (!secret) return "not_configured";
  const given = (new URL(request.url).searchParams.get("token") ?? "").trim();
  return given && same(given, secret) ? "ok" : "denied";
}

/** Basic auth with user and password from two env variables (Pipedrive webhook, A4b). */
export function checkBasic(request: Request, userEnv: string, passEnv: string): SecretCheck {
  const user = env(userEnv);
  const pass = env(passEnv);
  if (!user || !pass) return "not_configured";
  const m = /^Basic\s+(.+)$/i.exec(request.headers.get("authorization") ?? "");
  if (!m) return "denied";
  return same(Buffer.from(m[1], "base64").toString("utf8"), `${user}:${pass}`) ? "ok" : "denied";
}

/** Answer for a refused request: 503 names the missing variable, 401 just refuses. */
export function refusal(check: Exclude<SecretCheck, "ok">, variables: string): NextResponse {
  if (check === "not_configured") {
    return NextResponse.json({ erro: `Não configurado nesta implantação: ${variables}. Cadastre na Vercel (Production) e faça um novo deploy.` }, { status: 503 });
  }
  return new NextResponse("Unauthorized", { status: 401 });
}
