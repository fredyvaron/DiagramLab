import { create } from "zustand"

import {
  ApiError,
  apiErrorMessage,
  clearCredentials,
  fetchCurrentUser,
  login as apiLogin,
  logoutUser,
  readCredentials,
  registerAndLogin,
  writeCredentials,
  type Credentials,
} from "@/lib/api"

type AuthStatus = "idle" | "checking" | "authenticated" | "anonymous" | "error"

interface AuthState {
  status: AuthStatus
  credentials: Credentials | null
  email: string | null
  error: string | null
  loginOpen: boolean
  restore: () => Promise<void>
  login: (email: string, password: string) => Promise<boolean>
  register: (email: string, password: string) => Promise<boolean>
  logout: () => void
  openLogin: () => void
  closeLogin: () => void
  clearError: () => void
}

export const useAuthStore = create<AuthState>((set, get) => ({
  status: "idle",
  credentials: null,
  email: null,
  error: null,
  loginOpen: false,

  restore: async () => {
    set({ status: "checking", error: null })
    try {
      const user = await fetchCurrentUser()
      const credentials = { email: user.email }
      writeCredentials(credentials)
      set({ status: "authenticated", credentials, email: user.email, error: null })
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        clearCredentials()
        set({ status: "anonymous", credentials: null, email: null, error: null })
        return
      }
      if (error instanceof ApiError && error.status === 0) {
        const offlineCredentials = readCredentials()
        if (offlineCredentials) {
          set({
            status: "authenticated",
            credentials: offlineCredentials,
            email: offlineCredentials.email,
            error: `${apiErrorMessage(error)} Modo sin conexión: se usa la sesión local guardada en este navegador.`,
          })
          return
        }
      }
      clearCredentials()
      set({ status: "anonymous", credentials: null, email: null, error: apiErrorMessage(error) })
    }
  },

  login: async (email, password) => {
    set({ status: "checking", error: null })
    try {
      const user = await apiLogin(email, password)
      const credentials = { email: user.email }
      writeCredentials(credentials)
      set({
        status: "authenticated",
        credentials,
        email: user.email,
        error: null,
        loginOpen: false,
      })
      return true
    } catch (error) {
      clearCredentials()
      set({ status: "anonymous", credentials: null, email: null, error: apiErrorMessage(error) })
      return false
    }
  },

  register: async (email, password) => {
    set({ status: "checking", error: null })
    try {
      const user = await registerAndLogin(email, password)
      const credentials = { email: user.email }
      writeCredentials(credentials)
      set({
        status: "authenticated",
        credentials,
        email: user.email,
        error: null,
        loginOpen: false,
      })
      return true
    } catch (error) {
      clearCredentials()
      set({ status: "anonymous", credentials: null, email: null, error: apiErrorMessage(error) })
      return false
    }
  },

  logout: () => {
    void logoutUser().catch(() => undefined)
    clearCredentials()
    set({ status: "anonymous", credentials: null, email: null, error: null })
  },

  openLogin: () => set({ loginOpen: true, error: null }),
  closeLogin: () => set({ loginOpen: false, error: null }),
  clearError: () => {
    if (get().error) set({ error: null })
  },
}))
