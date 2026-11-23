import { ApiError, apiErrorMessage, request } from "@/lib/api/client"
import type { AuthenticatedUser, Credentials, PasswordCredentials, UserResponse } from "@/lib/api/types"

const AUTH_EMAIL_KEY = "diagramlab:auth:email"
const LEGACY_CREDENTIALS_KEY = "diagramlab:auth:credentials"

function getSessionStorage(): Storage | null {
  if (typeof window === "undefined") return null
  try {
    return window.sessionStorage ?? null
  } catch {
    // Access to storage can be blocked by browser privacy settings.
    return null
  }
}

function removeLegacyCredentials(storage: Storage): void {
  try {
    storage.removeItem(LEGACY_CREDENTIALS_KEY)
  } catch {
    // A failed cleanup is equivalent to no legacy credentials.
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

/** Reads only the email kept for local-first/offline operation. */
export function readCredentials(): Credentials | null {
  const storage = getSessionStorage()
  if (!storage) return null
  removeLegacyCredentials(storage)
  try {
    const email = storage.getItem(AUTH_EMAIL_KEY)
    return email ? { email } : null
  } catch {
    // A corrupted or inaccessible session is equivalent to no session.
    return null
  }
}

/** Persists only the email; passwords never reach sessionStorage. */
export function writeCredentials(credentials: Credentials): void {
  const storage = getSessionStorage()
  if (!storage) return
  removeLegacyCredentials(storage)
  try {
    storage.setItem(AUTH_EMAIL_KEY, credentials.email)
  } catch {
    // The in-memory auth state still works when storage is unavailable.
  }
}

export function clearCredentials(): void {
  const storage = getSessionStorage()
  if (!storage) return
  removeLegacyCredentials(storage)
  try {
    storage.removeItem(AUTH_EMAIL_KEY)
  } catch {
    // Nothing else to do when storage cannot be modified.
  }
}

function splitCredentials(emailOrInput: string | PasswordCredentials, password?: string): PasswordCredentials {
  if (typeof emailOrInput === "string") {
    return { email: normalizeEmail(emailOrInput), password: password ?? "" }
  }
  return { email: normalizeEmail(emailOrInput.email), password: emailOrInput.password }
}

export function registerUser(email: string, password: string): Promise<UserResponse>
export function registerUser(input: PasswordCredentials): Promise<UserResponse>
export function registerUser(
  emailOrInput: string | PasswordCredentials,
  password?: string,
): Promise<UserResponse> {
  const { email, password: secret } = splitCredentials(emailOrInput, password)
  return request<UserResponse>("/users", {
    method: "POST",
    body: { name: email.split("@")[0] || "Usuario", email, password: secret },
  })
}

/** Starts the HttpOnly session; the password is only present in the request body. */
export async function loginUser(email: string, password: string): Promise<AuthenticatedUser> {
  const normalizedEmail = normalizeEmail(email)
  try {
    const user = await request<AuthenticatedUser>("/auth/login", {
      method: "POST",
      body: { email: normalizedEmail, password },
    })
    writeCredentials({ email: user.email })
    return user
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      throw new ApiError("Correo o contraseña incorrectos.", error.status, error.problem)
    }
    throw error
  }
}

/**
 * Resolves the current session from the server cookie.
 * The optional argument is accepted for backwards compatibility and ignored.
 */
export async function fetchCurrentUser(_credentials?: Credentials): Promise<AuthenticatedUser> {
  return request<AuthenticatedUser>("/auth/me")
}

export async function logoutUser(): Promise<void> {
  try {
    await request<void>("/auth/logout", { method: "POST" })
  } finally {
    clearCredentials()
  }
}

export async function registerAndLogin(email: string, password: string): Promise<AuthenticatedUser>
export async function registerAndLogin(input: PasswordCredentials): Promise<AuthenticatedUser>
export async function registerAndLogin(
  emailOrInput: string | PasswordCredentials,
  password?: string,
): Promise<AuthenticatedUser> {
  const { email, password: secret } = splitCredentials(emailOrInput, password)
  try {
    await registerUser(email, secret)
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) {
      throw new ApiError("Ya existe un usuario con ese correo. Inicia sesión.", error.status, error.problem)
    }
    throw new ApiError(apiErrorMessage(error), error instanceof ApiError ? error.status : 0)
  }
  return loginUser(email, secret)
}

/** Backwards-compatible name for `loginUser`. */
export function login(email: string, password: string): Promise<AuthenticatedUser>
export function login(input: PasswordCredentials): Promise<AuthenticatedUser>
export function login(
  emailOrInput: string | PasswordCredentials,
  password?: string,
): Promise<AuthenticatedUser> {
  const { email, password: secret } = splitCredentials(emailOrInput, password)
  return loginUser(email, secret)
}

/** Alias kept for callers that used the old verification helper. */
export const verifyCredentials = fetchCurrentUser
