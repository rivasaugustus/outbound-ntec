import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

// Prisma 7: conexão em runtime via driver adapter (node-pg).
// DATABASE_URL = Supabase pooled (Transaction pooler, porta 6543).
// Em serverless (Vercel) cada instância abre o próprio pool: poucas conexões por instância evitam
// esgotar o pooler do Supabase. Ajustável por DATABASE_POOL_MAX.
const poolMax = Number(process.env.DATABASE_POOL_MAX ?? (process.env.VERCEL ? 1 : 5));

function createPrismaClient() {
  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL,
    max: poolMax,
    connectionTimeoutMillis: 10_000, // o pg não tem timeout por padrão (o Prisma 6 usava 5s)
    idleTimeoutMillis: 10_000,
  });
  return new PrismaClient({ adapter });
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export default prisma;
