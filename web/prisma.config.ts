import "dotenv/config";
import { defineConfig } from "prisma/config";

// Prisma 7 não carrega o .env sozinho (por isso o dotenv acima).
// A URL do CLI precisa ser a conexão DIRETA (5432): migrations não funcionam pelo pooler (6543).
// Sem DIRECT_URL (ex.: `prisma generate` no CI), a URL fica vazia: generate não conecta no banco.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed/index.ts",
  },
  datasource: {
    url: process.env.DIRECT_URL ?? "",
  },
});
