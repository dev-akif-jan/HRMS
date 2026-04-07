import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import type { UserPublic } from '../api/types'

const API = import.meta.env.VITE_API_BASE_URL ?? ''

interface AuthState {
  accessToken: string | null
  refreshToken: string | null
  user: UserPublic | null
  setSession: (access: string, refresh: string, user: UserPublic) => void
  clearSession: () => void
  updateUser: (user: UserPublic) => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      refreshToken: null,
      user: null,
      setSession: (access, refresh, user) =>
        set({ accessToken: access, refreshToken: refresh, user }),
      clearSession: () => set({ accessToken: null, refreshToken: null, user: null }),
      updateUser: (user) => set({ user }),
    }),
    { name: 'ce-auth' },
  ),
)

export function apiUrl(path: string): string {
  const p = path.startsWith('/') ? path : `/${path}`
  return `${API}${p}`
}
