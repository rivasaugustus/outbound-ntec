import { NextRequest, NextResponse } from "next/server";

import { checkBearer, refusal } from "@/utils/api/server/publicSecrets";
import { lerPedido } from "@/lib/outbound/ats-skill";
import { handleSkill } from "@/backend/services/ats";

// The criar-card skill: conferir, marcar and remarcar ATs (Bearer ATS_INGEST_TOKEN). Public and
// outside handleRoute on purpose: it keeps the old app's contract (`{ ok, ... }` / `{ ok: false, erro }`
// in Portuguese, 201/200/404/400), not the `{ error: { message } }` shape, because an external
// client (the skill) depends on it. Contract: lib/outbound/ats-skill.ts.
export async function POST(request: NextRequest) {
  const check = checkBearer(request, "ATS_INGEST_TOKEN");
  if (check !== "ok") return refusal(check, "ATS_INGEST_TOKEN");
  let body: unknown = null;
  try { body = await request.json(); } catch { return NextResponse.json({ ok: false, erro: "Corpo JSON inválido." }, { status: 400 }); }
  const read = lerPedido(body);
  if ("erro" in read) return NextResponse.json({ ok: false, erro: read.erro }, { status: 400 });
  try {
    const r = await handleSkill(read.pedido);
    return NextResponse.json(r.corpo, { status: r.status });
  } catch (e) {
    console.error("[api/public/ats]", e);
    return NextResponse.json({ ok: false, erro: "Erro interno ao gravar." }, { status: 500 });
  }
}
