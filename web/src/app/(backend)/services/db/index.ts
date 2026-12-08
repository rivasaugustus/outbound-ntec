import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

// Prisma 7: conexão em runtime via driver adapter (node-pg).
// DATABASE_URL = Supabase pooled (Transaction pooler, porta 6543).
// Em serverless (Vercel) cada instância abre o próprio pool: poucas conexões por instância evitam
// esgotar o pooler do Supabase. 3 deixa os Promise.all dos services rodarem juntos (com 1 eles
// viravam fila). Ajustável por DATABASE_POOL_MAX.
const poolMax = Number(process.env.DATABASE_POOL_MAX ?? (process.env.VERCEL ? 3 : 5));

function createPrismaClient() {
  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL,
    // Sessão em UTC: com um Postgres local em America/Sao_Paulo, timestamptz lidos sem join
    // voltavam 3h deslocados (com join, certos). O Supabase já é UTC; fixar evita depender disso.
    options: "-c TimeZone=UTC",
    max: poolMax,
    connectionTimeoutMillis: 10_000, // o pg não tem timeout por padrão (o Prisma 6 usava 5s)
    idleTimeoutMillis: 60_000, // a conexão aberta sobrevive às pausas entre cliques (abrir custa TCP + TLS + auth)
  });
  return new PrismaClient({ adapter });
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export default prisma;
