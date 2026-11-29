import { vi } from 'vitest'
import { mockAuth } from './mocks/auth'

vi.mock('better-auth/next-js', () => ({
  nextCookies: () => ({})
}))

vi.mock('@/auth', () => ({
  auth: mockAuth
}))
// headers() do Next só existe dentro de uma requisição real; nos testes devolve headers vazios.
vi.mock('next/headers', () => ({
  headers: async () => new Headers(),
}))
