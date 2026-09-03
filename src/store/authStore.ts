import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { User, LoginResult } from '@/api/types'
import { authApi } from '@/api/auth'

interface AuthState {
  token: string | null
  user: User | null
  loading: boolean

  login: (username: string, password: string) => Promise<User>
  register: (data: { username: string; password: string; email?: string; displayName?: string }) => Promise<User>
  logout: () => void
  fetchMe: () => Promise<User>
}

/** axios 拦截器读这个 key 拿 token */
const TOKEN_KEY = 'token'

function syncTokenToLocalStorage(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      loading: false,

      login: async (username, password) => {
        set({ loading: true })
        try {
          const result: LoginResult = await authApi.login(username, password)
          set({ token: result.token, user: result.user })
          syncTokenToLocalStorage(result.token)
          return result.user
        } finally {
          set({ loading: false })
        }
      },

      register: async (data) => {
        set({ loading: true })
        try {
          const result: LoginResult = await authApi.register(data)
          set({ token: result.token, user: result.user })
          syncTokenToLocalStorage(result.token)
          return result.user
        } finally {
          set({ loading: false })
        }
      },

      logout: () => {
        set({ token: null, user: null })
        syncTokenToLocalStorage(null)
      },

      fetchMe: async () => {
        const me = await authApi.me()
        set({ user: me })
        return me
      },
    }),
    {
      name: 'intelligence-auth',
      partialize: (state) => ({ token: state.token, user: state.user }),
      onRehydrateStorage: () => (state) => {
        // 刷新页面时 zustand 从 localStorage 恢复状态，同步 token 到 axios 用的 key
        if (state?.token) syncTokenToLocalStorage(state.token)
      },
    },
  ),
)
