import type { Role } from '@/generated/prisma/enums';

// Papéis aceitos por método. Indefinido = basta estar logado. Admin sempre passa (ver lib/auth/access).
export type AllowedRoutes = {
  GET?: readonly Role[]
  POST?: readonly Role[]
  PATCH?: readonly Role[]
  DELETE?: readonly Role[]
}
