import { vi } from 'vitest';
import type { Access } from '@/lib/auth/access';

let currentAccess: Access | null = null
let currentUser: { id: string; email: string; name: string } | null = null
let currentSession: { id: string; userId: string; expiresAt: Date; token: string } | null = null

export const getCurrentAccess = () => currentAccess;

/** null = deslogado. */
export const setCurrentAccess = (access: Access | null) => {
  currentAccess = access

  if (access) {
    currentUser = { id: '11111111-1111-4111-8111-111111111111', email: 'test@polijunior.com.br', name: 'Test User' }
    currentSession = {
      id: 'test-session-id',
      userId: '11111111-1111-4111-8111-111111111111',
      expiresAt: new Date(Date.now() + 864000),
      token: 'test-token'
    }
  } else {
    currentUser = null
    currentSession = null
  }
}

export const mockAuth = {
  api: {
    getSession: vi.fn().mockImplementation(() => {
      if (!currentSession) {
        return Promise.resolve(null)
      }
      return Promise.resolve({ user: currentUser, session: currentSession, access: currentAccess })
    }),
    getAccessToken: vi.fn(), // A6: Google token of a user (calendar service)
  }
}
