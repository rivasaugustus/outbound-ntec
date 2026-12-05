import { NextResponse } from "next/server";
import { toErrorMessage } from "../toErrorMessage";

/** Business-rule error thrown by services; handled into `{ error: { message } }` with this status. */
export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "ApiError";
  }
}

export const notFound = (what: string) => new ApiError(404, `${what} não encontrado`);
export const conflict = (message: string) => new ApiError(409, message);

// Postgres codes raised by our integrity rules (docs/data-model/integrity.sql).
const PG_CONFLICT_MESSAGES: Record<string, string> = {
  "23505": "Já existe um registro com esses dados",
  "23P01": "As datas se sobrepõem a outro período",
  "23514": "Os dados violam uma regra do banco (datas ou valores inválidos)",
  "23503": "O registro está em uso e não pode ser removido",
};

type MaybePrismaError = {
  code?: unknown;
  meta?: { driverAdapterError?: { cause?: { originalCode?: unknown; code?: unknown } } };
};

/** Original Postgres SQLSTATE behind a Prisma error (P2039/P2010 wrap raw driver errors). */
function pgCode(error: MaybePrismaError): string | undefined {
  const cause = error.meta?.driverAdapterError?.cause;
  const code = cause?.originalCode ?? cause?.code;
  return typeof code === "string" ? code : undefined;
}

/**
 * Maps Prisma/DB errors to HTTP responses so integrity violations are 4xx, not 500.
 * Returns null when the error is not a known DB error.
 */
export function dbErrorResponse(error: unknown): NextResponse | null {
  if (!error || typeof error !== "object") return null;
  const e = error as MaybePrismaError;
  switch (e.code) {
    case "P2002":
      return NextResponse.json(toErrorMessage(PG_CONFLICT_MESSAGES["23505"]), { status: 409 });
    case "P2003":
      return NextResponse.json(toErrorMessage(PG_CONFLICT_MESSAGES["23503"]), { status: 409 });
    case "P2025":
      return NextResponse.json(toErrorMessage("Registro não encontrado"), { status: 404 });
    case "P2010":
    case "P2039": {
      const code = pgCode(e);
      const message = code ? PG_CONFLICT_MESSAGES[code] : undefined;
      if (message) return NextResponse.json(toErrorMessage(message), { status: 409 });
      // RAISE EXCEPTION in our triggers (e.g. check_sector_pair): bad input, not a server error
      if (code === "P0001") return NextResponse.json(toErrorMessage("Os dados violam uma regra do banco"), { status: 400 });
      return null;
    }
    default:
      return null;
  }
}

/** A unique-key violation, whether Prisma reports it as P2002 or as the raw 23505 behind P2039/P2010. */
export function isUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const e = error as MaybePrismaError;
  return e.code === "P2002" || pgCode(e) === "23505";
}
